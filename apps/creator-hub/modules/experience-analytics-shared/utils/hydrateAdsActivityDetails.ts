import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import { AdsActivityEventType } from '@modules/clients/analytics/annotations/adsActivityAnnotations';
import { AnnotationType } from '@modules/clients/analytics/annotations/annotations';
import {
  emptyCampaignCreativePreview,
  getCampaignCreativePreviews,
} from '@modules/clients/analytics/annotations/campaignCreatives';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';
import { getCampaignListEntriesForUniverse } from '@modules/clients/analytics/annotations/campaignName';
import {
  campaignNameFreshnessMs,
  campaignNameQueryKey,
  campaignNameQueryOptions,
} from '../components/TimeSeriesAnnotationLabels/useCampaignNameQuery';
import {
  recordedCampaignAdsFreshnessMs,
  recordedCampaignAdsQueryKey,
} from '../components/TimeSeriesAnnotationLabels/useRecordedCampaignAdsQuery';
import { isAnalyticsAbortError } from './isAnalyticsAbortError';

// Bound fallback traffic when many names are missing from the campaign list.
const MAX_CONCURRENT_CAMPAIGN_NAME_FETCHES = 4;

// Hydrate Ads details alongside the annotations, as other image annotations do.
// One bounded Campaign list read supplies each Campaign's name and creative IDs, then one
// batched thumbnail read supplies the preview image; no per-Campaign history reads.
export const hydrateAdsActivityDetails = async (
  queryClient: QueryClient,
  annotations: TimeSeriesAnnotation[],
  scope: string,
  universeId: number,
  prefetchSignal?: AbortSignal,
) => {
  // Campaign ID -> whether a start/resume marker needs the creative preview.
  const campaigns = new Map<string, boolean>();
  annotations.forEach((annotation) => {
    if (annotation.type !== AnnotationType.AdsActivity) {
      return;
    }
    const needsPreview =
      annotation.eventType === AdsActivityEventType.CampaignStarted ||
      annotation.eventType === AdsActivityEventType.CampaignResumed;
    campaigns.set(
      annotation.campaignId,
      (campaigns.get(annotation.campaignId) ?? false) || needsPreview,
    );
  });

  if (prefetchSignal?.aborted || campaigns.size === 0) {
    return;
  }
  const isStale = (key: readonly unknown[], freshnessMs: number) => {
    const state = queryClient.getQueryState(key);
    return (
      state?.fetchStatus !== 'fetching' &&
      (state?.status !== 'success' ||
        state.isInvalidated ||
        Date.now() - state.dataUpdatedAt >= freshnessMs)
    );
  };
  const unresolvedNames = [...campaigns.keys()].filter((id) =>
    isStale(campaignNameQueryKey(scope, id), campaignNameFreshnessMs),
  );
  const unresolvedPreviews = [...campaigns.entries()]
    .filter(
      ([id, needsPreview]) =>
        needsPreview &&
        isStale(recordedCampaignAdsQueryKey(scope, id), recordedCampaignAdsFreshnessMs),
    )
    .map(([id]) => id);
  const ids = [...new Set([...unresolvedNames, ...unresolvedPreviews])].sort();

  if (ids.length > 0) {
    const beforeNames = new Map(
      ids.map((id) => [id, queryClient.getQueryState(campaignNameQueryKey(scope, id))]),
    );
    const beforePreviews = new Map(
      ids.map((id) => [id, queryClient.getQueryState(recordedCampaignAdsQueryKey(scope, id))]),
    );
    const batchKey = [
      'campaign-list-prefetch',
      scope,
      universeId,
      ids,
      [...unresolvedPreviews].sort(),
    ] as const;
    try {
      const batchOptions = queryOptions({
        queryKey: batchKey,
        queryFn: async ({ signal: querySignal }) => {
          const controller = new AbortController();
          const signals = prefetchSignal ? [querySignal, prefetchSignal] : [querySignal];
          const abort = () => controller.abort();
          signals.forEach((source) => {
            if (source.aborted) {
              abort();
            } else {
              source.addEventListener('abort', abort, { once: true });
            }
          });
          const signal = controller.signal;
          try {
            throwIfAborted(signal);
            const entries = await getCampaignListEntriesForUniverse(ids, universeId, signal);
            const assetIdsByCampaign: Record<string, number[]> = {};
            unresolvedPreviews.forEach((id) => {
              assetIdsByCampaign[id.toLowerCase()] = entries[id.toLowerCase()]?.assetIds ?? [];
            });
            let previews: Record<string, CampaignCreativePreview> = {};
            try {
              previews = await getCampaignCreativePreviews(assetIdsByCampaign, signal);
            } catch {
              // A thumbnail failure leaves names usable and previews empty.
              throwIfAborted(signal);
            }
            return { entries, previews };
          } catch (error) {
            // Normalize transport-specific cancellation errors for a caller sharing this query.
            throwIfAborted(signal);
            throw error;
          } finally {
            signals.forEach((source) => source.removeEventListener('abort', abort));
          }
        },
        retry: false,
        staleTime: campaignNameFreshnessMs,
        gcTime: 300_000,
      });
      let result;
      try {
        result = await queryClient.fetchQuery(batchOptions);
      } catch (error) {
        if (prefetchSignal?.aborted || !isAnalyticsAbortError(error)) {
          throw error;
        }
        // The shared request may belong to an obsolete caller; retry for this live caller.
        result = await queryClient.fetchQuery(batchOptions);
      }
      const updatedAt = queryClient.getQueryState(batchKey)?.dataUpdatedAt ?? 0;
      if (prefetchSignal?.aborted) {
        return;
      }
      // A late list result must not replace a newer individual result.
      const canWrite = (
        key: readonly unknown[],
        before: ReturnType<QueryClient['getQueryState']>,
      ) => {
        const state = queryClient.getQueryState(key);
        return (
          state === before &&
          state?.fetchStatus !== 'fetching' &&
          Math.max(state?.dataUpdatedAt ?? 0, state?.errorUpdatedAt ?? 0) < updatedAt
        );
      };
      ids.forEach((id) => {
        const lower = id.toLowerCase();
        const name = result.entries[lower]?.name;
        const nameKey = campaignNameQueryKey(scope, id);
        if (name && canWrite(nameKey, beforeNames.get(id))) {
          queryClient.setQueryData(nameKey, name, { updatedAt });
        }
        if (unresolvedPreviews.includes(id)) {
          const previewKey = recordedCampaignAdsQueryKey(scope, id);
          const preview = result.previews[lower] ?? emptyCampaignCreativePreview;
          if (canWrite(previewKey, beforePreviews.get(id))) {
            queryClient.setQueryData(previewKey, preview, { updatedAt });
          }
        }
      });
    } catch {
      if (prefetchSignal?.aborted) {
        return;
      }
      // List failures leave the individual name lookup and ID fallback intact; markers stay usable.
      unresolvedPreviews.forEach((id) => {
        const key = recordedCampaignAdsQueryKey(scope, id);
        const state = queryClient.getQueryState(key);
        if (!state || state.status === 'error') {
          queryClient.setQueryData(key, emptyCampaignCreativePreview);
        }
      });
    }
  }
  if (prefetchSignal?.aborted) {
    return;
  }
  // Names missing from the list fall back to the exact-ID read; cached names are reused.
  const tasks = [...campaigns.keys()].map((campaignId) => async () => {
    try {
      await queryClient.fetchQuery(campaignNameQueryOptions(scope, campaignId, universeId));
    } catch {
      // The tooltip falls back to the recorded Campaign ID.
    }
  });
  let nextTask = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(MAX_CONCURRENT_CAMPAIGN_NAME_FETCHES, tasks.length) },
      async () => {
        while (nextTask < tasks.length) {
          const task = tasks[nextTask];
          nextTask += 1;
          await task();
        }
      },
    ),
  );
};
