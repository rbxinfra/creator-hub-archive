'use memo';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { queryOptions, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import type { TRAQIV2Dimension, TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2UIPseudoDimension,
} from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import type {
  TAnnotationId,
  TimeSeriesAnnotation,
} from '@modules/charts-generic/charts/types/Annotations';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import { useAnnotationsClient } from '@modules/charts-generic/context/AnnotationsClientProvider';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type {
  AnnotationAlertType,
  RAQIV2ChartResource,
  RAQIV2QueryFilter,
} from '@modules/clients/analytics';
import { AnnotationType, isAnnotationAlertType } from '@modules/clients/analytics';
import { AdsActivityEventType } from '@modules/clients/analytics/annotations/adsActivityAnnotations';
import {
  emptyCampaignCreativePreview,
  getCampaignCreativePreviews,
} from '@modules/clients/analytics/annotations/campaignCreatives';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';
import { getCampaignListEntriesForUniverse } from '@modules/clients/analytics/annotations/campaignName';
import useAnalyticsAlertReadPermissions from '@modules/experience-alerts/hooks/useAnalyticsAlertReadPermissions';
import { getRecordEntries } from '@modules/miscellaneous/utils/helperUtils';
import { adaptConfiguredAlertIncidentsToRangeAnnotations } from '../adapters/configuredAlertIncidentAdapter';
import { adaptAlertAnnotationSeriesToRange } from '../adapters/customAnnotationAdapter';
import {
  campaignNameFreshnessMs,
  campaignNameQueryKey,
  campaignNameQueryOptions,
} from '../components/TimeSeriesAnnotationLabels/useCampaignNameQuery';
import {
  recordedCampaignAdsFreshnessMs,
  recordedCampaignAdsQueryKey,
  useCampaignPreviewSubscriptions,
} from '../components/TimeSeriesAnnotationLabels/useRecordedCampaignAdsQuery';
import type {
  SourceMetricConfig,
  SourceMetricConfigWithSeverityDimension,
  SourceMetricConfigWithChartSpec,
} from '../constants/annotationConfig';
import {
  AnnotationConfig,
  MetricAnnotationType,
  isAnnotationTypeNotSelectable,
} from '../constants/annotationConfig';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type RAQIV2ChartContext from '../types/RAQIV2ChartContext';
import computeRAQIV2SpecOverride from '../utils/computeRAQIV2SpecOverride';
import getMetricTooltipWithLinkRenderer from '../utils/getMetricTooltipWithLinkRenderer';
import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import type { RAQIV2CombinedAPIClientWrapper } from '../utils/makeRAQIV2Request';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import useMappedApiRequest from './useMappedApiRequest';
import { useAnnotationConfiguration } from './useStatusConfiguration';

type RequestContextByUniqueKey = Map<
  string,
  {
    supportedMetrics: TRAQIV2UIMetric[];
    sourceMetricConfig: SourceMetricConfigWithSeverityDimension;
  }
>;

type ChartContextAnnotationsOverride = {
  annotationRequestKey: string;
  replacedAnnotationTypes: AnnotationAlertType[];
  annotations: TimeSeriesAnnotation[];
};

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
    Array.from({ length: Math.min(4, tasks.length) }, async () => {
      while (nextTask < tasks.length) {
        const task = tasks[nextTask];
        nextTask += 1;
        await task();
      }
    }),
  );
};

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType: MetricAnnotationType.AlertMetricWithSeverityDimension,
): SourceMetricConfigWithSeverityDimension[];

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType: MetricAnnotationType.AlertMetricWithChartContext,
): SourceMetricConfigWithChartSpec[];

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType:
    | MetricAnnotationType.AlertMetricWithSeverityDimension
    | MetricAnnotationType.AlertMetricWithChartContext,
): (SourceMetricConfigWithSeverityDimension | SourceMetricConfigWithChartSpec)[] {
  const { perMetricConfigs } = AnnotationConfig[annotationType];
  const contexts: SourceMetricConfig[] = [];

  getRecordEntries(perMetricConfigs).forEach(([, perMetricConfig]) => {
    if (
      perMetricConfig.type === metricAnnotationType &&
      'sourceMetricContextInPriorityOrder' in perMetricConfig
    ) {
      const { sourceMetricContextInPriorityOrder } = perMetricConfig;
      sourceMetricContextInPriorityOrder.forEach((context, priority) => {
        contexts.push({ ...context, priority });
      });
    }
  });

  return contexts;
}

function buildRequestsContextByUniqueKey(
  annotationType: AnnotationAlertType,
): RequestContextByUniqueKey {
  const contexts = getSourceMetricContextsForAnnotationType(
    annotationType,
    MetricAnnotationType.AlertMetricWithSeverityDimension,
  );

  return contexts.reduce((acc, context) => {
    const { metric: sourceMetric, granularity, breakdown, descriptionLink, priority } = context;
    const key = `${sourceMetric}-${granularity}-${breakdown}-${descriptionLink}`;
    const value = acc.get(key);
    if (value) {
      value.supportedMetrics.push(sourceMetric);
    } else {
      acc.set(key, {
        supportedMetrics: [sourceMetric],
        sourceMetricConfig: {
          metric: sourceMetric,
          granularity,
          breakdown,
          descriptionLink,
          priority,
        },
      });
    }
    return acc;
  }, new Map<string, { supportedMetrics: TRAQIV2UIMetric[]; sourceMetricConfig: SourceMetricConfigWithSeverityDimension }>());
}

async function fetchInitialAnnotationAlerts(
  annotationType: AnnotationAlertType,
  resource: RAQIV2ChartResource,
  startUtc: Date,
  endUtc: Date,
  raqiClient: RAQIV2CombinedAPIClientWrapper,
): Promise<TimeSeriesAnnotation[]> {
  const requestsContextByUniqueKey = buildRequestsContextByUniqueKey(annotationType);

  const requests = Array.from(requestsContextByUniqueKey.values()).map(
    async ({
      sourceMetricConfig: { metric, granularity, breakdown, descriptionLink, priority },
    }) => {
      const response = await makeRAQIV2Request(
        {
          resource,
          metric,
          breakdown: [breakdown],
          timeSpec: { rangeType: RAQIV2DateRangeType.Custom, startTime: startUtc, endTime: endUtc },
          granularity,
        },
        raqiClient,
      );
      return adaptAlertAnnotationSeriesToRange({
        annotationType,
        response,
        priority,
        descriptionLink,
        fallbackTooltipRenderer: getMetricTooltipWithLinkRenderer(metric, descriptionLink),
      });
    },
  );

  const responses = await Promise.all(requests);
  return responses.flat();
}

async function fetchAlertAnnotationsForChartContext(
  annotationType: AnnotationAlertType,
  context: RAQIV2ChartContext,
  raqiClient: RAQIV2CombinedAPIClientWrapper,
): Promise<TimeSeriesAnnotation[]> {
  const contexts = getSourceMetricContextsForAnnotationType(
    annotationType,
    MetricAnnotationType.AlertMetricWithChartContext,
  );

  const requests = contexts.map(async (sourceContext) => {
    const { metric, descriptionLink, priority, ...specOverride } = sourceContext;
    const requestSpec = computeRAQIV2SpecOverride(
      {
        breakdown: context.breakdown,
        filter: context.filter,
        granularity: context.granularity,
        timeSpec: context.timeSpec,
        limit: context.limit,
      },
      specOverride,
    );

    const response = await makeRAQIV2Request(
      {
        resource: context.resource,
        metric,
        breakdown: requestSpec.breakdown,
        filter: requestSpec.filter,
        timeSpec: requestSpec.timeSpec ?? context.timeSpec,
        granularity: requestSpec.granularity ?? context.granularity,
        limit: requestSpec.limit,
      },
      raqiClient,
    );

    return adaptAlertAnnotationSeriesToRange({
      annotationType,
      response,
      priority,
      descriptionLink,
      fallbackTooltipRenderer: getMetricTooltipWithLinkRenderer(metric, descriptionLink),
    });
  });

  const annotationArrays = await Promise.all(requests);
  return annotationArrays.flat();
}

const isValidAlertRAQIRequest = (
  breakdowns: readonly TRAQIV2Dimension[] | undefined,
  filters: readonly RAQIV2QueryFilter[] | undefined,
): boolean => {
  const hasPlaceVersionBreakdown =
    breakdowns?.some(
      (dim) =>
        dim === RAQIV2Dimension.PlaceVersion ||
        dim === RAQIV2UIPseudoDimension.LatestPlaceVersion ||
        dim === RAQIV2UIPseudoDimension.LatestPlaceVersionOnly,
    ) ?? false;
  const hasPlaceVersionFilter =
    filters?.some((filter) => filter.dimension === RAQIV2Dimension.PlaceVersion) ?? false;
  const hasPlaceFilter =
    filters?.some((filter) => filter.dimension === RAQIV2Dimension.Place) ?? false;
  const hasPlaceVersion = hasPlaceVersionBreakdown || hasPlaceVersionFilter;
  return !hasPlaceVersion || hasPlaceFilter;
};

const hasRequiredBreakdown = (
  contextBreakdowns: readonly TRAQIV2Dimension[] | undefined,
  requiredBreakdowns: readonly TRAQIV2Dimension[] | undefined,
): boolean => {
  if (!requiredBreakdowns || requiredBreakdowns.length === 0) {
    return true;
  }
  if (!contextBreakdowns || contextBreakdowns.length === 0) {
    return false;
  }
  return requiredBreakdowns.some((required) => contextBreakdowns.includes(required));
};

/**
 * Handles fetching and formatting of annotation data.
 */
export const useTimeSeriesAnnotations = ({
  resource,
  placeId,
  rootPlaceId,
  funnelName,
  annotationTypes: givenAnnotationTypes,
  startUtc,
  endUtc,
  adsScope,
}: {
  resource: RAQIV2ChartResource;
  placeId?: number;
  rootPlaceId?: number;
  funnelName?: string;
  annotationTypes: AnnotationType[];
  startUtc: Date;
  endUtc: Date;
  adsScope?: string;
}): {
  timeSeriesAnnotations: TimeSeriesAnnotation[] | null;
  getCurrentSupportedAnnotations: (
    metrics: NonEmptyArray<TRAQIV2UIMetric>,
    isSupportedOverride?: (annotationType: AnnotationType) => boolean | undefined,
    targetingDimensions?: readonly TRAQIV2Dimension[],
  ) => TimeSeriesAnnotation[] | undefined;
  updateTimeSeriesAnnotationsGivenChartContext: (context: RAQIV2ChartContext) => Promise<void>;
} & GenericChartState => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { client: raqiClient } = useRAQIV2Client(false);
  const { annotationsClient } = useAnnotationsClient(resource.type);
  const queryClient = useQueryClient();
  const [chartContextOverride, setChartContextOverride] =
    useState<ChartContextAnnotationsOverride | null>(null);
  const lastChartContextOwnerRef = useRef('');
  const latestChartContextOwnerRef = useRef('');
  const chartContextRequestGenerationRef = useRef(0);
  // status-config endpoint is universe-scoped; only forward the id when the resource is a Universe.
  // For Group/User resources, passing the id would be treated as a universeId and 403.
  const statusConfigUniverseId =
    resource.type === ChartResourceType.Universe ? resource.id : undefined;
  const { announcementAnnotations, isAnnotationTargetingMetric, isAnnotationRelevantToDimensions } =
    useAnnotationConfiguration(statusConfigUniverseId);

  const annotationTypes = useMemo(() => {
    // Collect all annotation types from AnnotationType that are classified as NotSelectableCategory
    const notSelectableAnnotationTypes = Object.values(AnnotationType).filter((annotationType) => {
      return isAnnotationTypeNotSelectable(annotationType);
    });
    return Array.from(new Set([...givenAnnotationTypes, ...notSelectableAnnotationTypes]));
  }, [givenAnnotationTypes]);
  // Configured-alert incidents are universe-scoped. The alert control plane needs a universe
  // enrolled in performance monitoring and view-analytics permission. Wait for those so we skip
  // the request instead of getting a 403.
  const needsIncidentPermission =
    resource.type === ChartResourceType.Universe &&
    annotationTypes.includes(AnnotationType.ConfiguredAlertIncident);
  const { canListIncidents, isPending: isIncidentPermissionPending } =
    useAnalyticsAlertReadPermissions(needsIncidentPermission ? resource.id : undefined);
  const annotationRequestKey = useMemo(
    () =>
      JSON.stringify({
        resource: { id: resource.id, type: resource.type },
        placeId,
        rootPlaceId,
        funnelName,
        annotationTypes: [...annotationTypes].sort(),
        startUtc: startUtc.toISOString(),
        endUtc: endUtc.toISOString(),
        adsScope,
      }),
    [adsScope, annotationTypes, endUtc, funnelName, placeId, resource, rootPlaceId, startUtc],
  );
  const activeAdsRequests = useRef(new Set<AbortController>());

  const fetchAnnotationsByTypes = useCallback(
    async (types: AnnotationType[]): Promise<Map<AnnotationType, TimeSeriesAnnotation[]>> => {
      const results = await Promise.all(
        types.map(async (annotationType): Promise<[AnnotationType, TimeSeriesAnnotation[]]> => {
          // Remaining `AnnotationType` values use the default branch (`getAnnotations` + hydrate).
          // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check -- default handles all non-alert/non-announcement types
          switch (annotationType) {
            case AnnotationType.RetentionCorhortDisclaimer:
              return [
                annotationType,
                [
                  {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- synthetic disclaimer row uses same id shape as server annotations
                    id: `${annotationType}-${startUtc.getTime()}-${endUtc.getTime()}` as TAnnotationId,
                    type: annotationType,
                    startUtc,
                    endUtc,
                  },
                ],
              ];
            case AnnotationType.ClientCrashRateNotStableAlert:
            case AnnotationType.MemoryStoreRequestsAlert:
            case AnnotationType.MemoryStoreMemoryUsageAlert: {
              const annotations = await fetchInitialAnnotationAlerts(
                annotationType,
                resource,
                startUtc,
                endUtc,
                raqiClient,
              );
              return [annotationType, annotations];
            }
            case AnnotationType.Announcement: {
              return [annotationType, announcementAnnotations];
            }
            case AnnotationType.ConfiguredAlertIncident: {
              if (needsIncidentPermission && !canListIncidents) {
                return [annotationType, []];
              }
              const items = await annotationsClient.getCustomAlertAnnotation({
                resource,
                startUtc,
                endUtc,
              });
              return [annotationType, adaptConfiguredAlertIncidentsToRangeAnnotations(items)];
            }
            default: {
              const controller =
                annotationType === AnnotationType.AdsActivity ? new AbortController() : undefined;
              if (controller) {
                activeAdsRequests.current.add(controller);
              }
              try {
                const annotations = await annotationsClient.getAnnotations({
                  annotationType,
                  resource,
                  placeId,
                  rootPlaceId,
                  funnelName,
                  startUtc,
                  endUtc,
                });
                const hydrated = await annotationsClient.hydrateAnnotations(
                  annotations,
                  annotationType,
                  translate,
                );
                if (controller && resource.type === ChartResourceType.Universe && adsScope) {
                  await hydrateAdsActivityDetails(
                    queryClient,
                    hydrated,
                    adsScope,
                    resource.id,
                    controller.signal,
                  );
                }
                return [annotationType, hydrated];
              } finally {
                if (controller) {
                  activeAdsRequests.current.delete(controller);
                }
              }
            }
          }
        }),
      );
      return new Map(results);
    },
    [
      annotationsClient,
      adsScope,
      endUtc,
      funnelName,
      placeId,
      raqiClient,
      queryClient,
      resource,
      rootPlaceId,
      startUtc,
      translate,
      announcementAnnotations,
      needsIncidentPermission,
      canListIncidents,
    ],
  );

  useEffect(() => {
    const requests = activeAdsRequests.current;
    return () => {
      requests.forEach((controller) => controller.abort());
      requests.clear();
    };
  }, [fetchAnnotationsByTypes]);

  const {
    isDataLoading,
    isResponseFailed,
    isUserForbidden,
    orderedData: initialAnnotationData,
  } = useMappedApiRequest(
    annotationTypes,
    fetchAnnotationsByTypes,
    !needsIncidentPermission || !isIncidentPermissionPending,
  );

  const initialTimeSeriesAnnotations = useMemo(
    () =>
      isDataLoading ? null : initialAnnotationData.flatMap((annotations) => annotations ?? []),
    [initialAnnotationData, isDataLoading],
  );
  const timeSeriesAnnotations = useMemo(() => {
    if (
      initialTimeSeriesAnnotations === null ||
      chartContextOverride?.annotationRequestKey !== annotationRequestKey
    ) {
      return initialTimeSeriesAnnotations;
    }
    return [
      ...initialTimeSeriesAnnotations.filter(
        (annotation) =>
          !isAnnotationAlertType(annotation.type) ||
          !chartContextOverride.replacedAnnotationTypes.includes(annotation.type),
      ),
      ...chartContextOverride.annotations,
    ];
  }, [annotationRequestKey, chartContextOverride, initialTimeSeriesAnnotations]);

  const campaignPreviewIds = useMemo(() => {
    if (!adsScope) {
      return [];
    }
    const ids = new Set<string>();
    timeSeriesAnnotations?.forEach((annotation) => {
      if (
        annotation.type === AnnotationType.AdsActivity &&
        (annotation.eventType === AdsActivityEventType.CampaignStarted ||
          annotation.eventType === AdsActivityEventType.CampaignResumed)
      ) {
        ids.add(annotation.campaignId);
      }
    });
    return [...ids];
  }, [adsScope, timeSeriesAnnotations]);
  useCampaignPreviewSubscriptions(adsScope ?? '', campaignPreviewIds);

  const getCurrentSupportedAnnotations = useCallback(
    (
      metrics: NonEmptyArray<TRAQIV2UIMetric>,
      isSupportedOverride?: (annotationType: AnnotationType) => boolean | undefined,
      targetingDimensions?: readonly TRAQIV2Dimension[],
    ) => {
      return timeSeriesAnnotations?.filter((annotation) => {
        const overide = isSupportedOverride?.(annotation.type);
        if (overide !== undefined) {
          return overide;
        }

        if (annotation.type === AnnotationType.Announcement) {
          const matchesMetricTarget = metrics.some((metric) =>
            isAnnotationTargetingMetric(annotation.id, metric),
          );
          const matchesDimensionTarget = isAnnotationRelevantToDimensions(
            annotation.id,
            targetingDimensions ?? [],
          );
          return matchesMetricTarget && matchesDimensionTarget;
        }

        if (annotation.type === AnnotationType.ConfiguredAlertIncident) {
          // Metric match is enforced here; full chart-context filtering
          // (filter / breakdown overlap with the annotation's alert config)
          // is layered on top by `shouldShowConfiguredAlertIncident` inside
          // `useChartTimeSeriesAnnotations` once the per-chart breakdown /
          // filter are in scope.
          return metrics.some((metric) => metric === annotation.metric);
        }

        const { showForUnconfiguredMetrics, perMetricConfigs } = AnnotationConfig[annotation.type];

        if (!showForUnconfiguredMetrics && !metrics.some((metric) => perMetricConfigs[metric])) {
          // if showForUnconfiguredMetrics is false,
          // and no per-metric config is found
          return false;
        }

        return true;
      });
    },
    [timeSeriesAnnotations, isAnnotationTargetingMetric, isAnnotationRelevantToDimensions],
  );

  const updateTimeSeriesAnnotationsGivenChartContext = useCallback(
    async (context: RAQIV2ChartContext) => {
      const contextHash = JSON.stringify({
        resource: context.resource,
        breakdown: context.breakdown,
        filter: context.filter,
        granularity: context.granularity,
        timeSpec: context.timeSpec,
        limit: context.limit,
      });
      const contextOwner = `${annotationRequestKey}:${contextHash}`;
      if (
        lastChartContextOwnerRef.current === contextOwner ||
        latestChartContextOwnerRef.current === contextOwner
      ) {
        return;
      }
      if (!isValidAlertRAQIRequest(context.breakdown, context.filter)) {
        return;
      }

      const allChartContextAnnotationTypes = annotationTypes.filter(
        (annotationType): annotationType is AnnotationAlertType =>
          getSourceMetricContextsForAnnotationType(
            annotationType,
            MetricAnnotationType.AlertMetricWithChartContext,
          ).length > 0,
      );

      if (allChartContextAnnotationTypes.length === 0) {
        return;
      }

      const chartContextAnnotationTypesToFetch = allChartContextAnnotationTypes.filter(
        (annotationType) => {
          const { perMetricConfigs } = AnnotationConfig[annotationType];
          const perMetricConfigEntries = getRecordEntries(perMetricConfigs);

          return perMetricConfigEntries.some(([, perMetricConfig]) => {
            if (perMetricConfig.type === MetricAnnotationType.AlertMetricWithChartContext) {
              return hasRequiredBreakdown(context.breakdown, perMetricConfig.requiredBreakdown);
            }
            return false;
          });
        },
      );

      // Claim ownership only once the request is going to run. Callers invoke this on every
      // chart-context change, so bumping the generation for a context that returns early
      // would cancel an in-flight fetch for a context that is still on screen.
      chartContextRequestGenerationRef.current += 1;
      const requestGeneration = chartContextRequestGenerationRef.current;
      latestChartContextOwnerRef.current = contextOwner;

      try {
        const updatedAnnotationsMap = await Promise.allSettled(
          chartContextAnnotationTypesToFetch.map(async (annotationType) => {
            const annotations = await fetchAlertAnnotationsForChartContext(
              annotationType,
              context,
              raqiClient,
            );
            return { annotationType, annotations };
          }),
        );
        if (
          chartContextRequestGenerationRef.current !== requestGeneration ||
          latestChartContextOwnerRef.current !== contextOwner
        ) {
          return;
        }

        const newAnnotations: TimeSeriesAnnotation[] = updatedAnnotationsMap
          .flatMap((item) => {
            if (item.status === 'rejected') {
              logAnalyticsError(`Fail to get annotation with chart context. ${item.reason}`);
              return null;
            }
            return item.value.annotations;
          })
          .filter((item) => item !== null);
        setChartContextOverride({
          annotationRequestKey,
          replacedAnnotationTypes: allChartContextAnnotationTypes,
          annotations: newAnnotations,
        });

        const everyFetchRejected =
          chartContextAnnotationTypesToFetch.length > 0 &&
          updatedAnnotationsMap.every((item) => item.status === 'rejected');
        if (everyFetchRejected) {
          // A completed-but-failed fetch must not occupy the owner slot, or the
          // next chart-context effect for this same hash can never retry.
          if (latestChartContextOwnerRef.current === contextOwner) {
            latestChartContextOwnerRef.current = '';
          }
        } else {
          lastChartContextOwnerRef.current = contextOwner;
        }
      } catch (error) {
        if (chartContextRequestGenerationRef.current !== requestGeneration) {
          return;
        }
        if (latestChartContextOwnerRef.current === contextOwner) {
          latestChartContextOwnerRef.current = '';
        }
        const detail = error instanceof Error ? error.message : String(error);
        logAnalyticsError(`Fail to get annotation with chart context. ${detail}`);
      }
    },
    [annotationRequestKey, annotationTypes, raqiClient],
  );

  return useMemo(
    () => ({
      isDataLoading,
      isResponseFailed,
      isUserForbidden,
      timeSeriesAnnotations,
      getCurrentSupportedAnnotations,
      updateTimeSeriesAnnotationsGivenChartContext,
    }),
    [
      isDataLoading,
      isResponseFailed,
      isUserForbidden,
      timeSeriesAnnotations,
      getCurrentSupportedAnnotations,
      updateTimeSeriesAnnotationsGivenChartContext,
    ],
  );
};

export default useTimeSeriesAnnotations;
