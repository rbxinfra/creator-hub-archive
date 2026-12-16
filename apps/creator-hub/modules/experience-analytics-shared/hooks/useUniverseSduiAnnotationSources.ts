import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AnalyticsGranularity,
  AnalyticsQueryStaleTime,
  type CoreAnnotationSource,
} from '@rbx/creator-analytics/core';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { adsActivityAnnotationsEnabled } from '@generated/flags/advertiserPublisherExperience';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { fetchUniverseAnnotationEvents } from '@modules/charts-generic/context/annotations/universeAnnotationEvents';
import useLocale from '@modules/charts-generic/context/useLocale';
import { hasSimilarityBenchmark } from '@modules/clients/analytics/analyticsBenchmark';
import { ChartResourceType } from '@modules/clients/analytics/analyticsRAQIShared';
import { AnnotationType } from '@modules/clients/analytics/annotations/annotations';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { universeEventMarker, universeEventTypes } from '../adapters/universeEventMarker';
import { recordedCampaignAdsQueryKey } from '../components/TimeSeriesAnnotationLabels/useRecordedCampaignAdsQuery';
import { hydrateAdsActivityDetails } from '../utils/hydrateAdsActivityDetails';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';

export default function useUniverseSduiAnnotationSources(rootPlaceId?: number) {
  const client = useQueryClient();
  const scope = useRAQIV2ExecutionScope();
  const locale = useLocale();
  const { translate } = useTranslationWrapper(useTranslation());
  const ads = useFlag(adsActivityAnnotationsEnabled);
  const enableAds = ads.ready && ads.value;
  const groupId = useCurrentGroup()?.id;

  return useMemo(
    () =>
      universeEventTypes
        .filter((id) => id !== AnnotationType.AdsActivity || enableAds)
        .map<CoreAnnotationSource>((id) => ({
          id,
          isSupported: ({ resource, filter, breakdown, granularity, latestDataTimestamp }) =>
            resource.type === ChartResourceType.Universe &&
            // Insights marks changes to the universe benchmark, not a filtered cohort.
            (id !== AnnotationType.Benchmark ||
              (latestDataTimestamp !== undefined &&
                granularity === AnalyticsGranularity.OneDay &&
                !filter?.length &&
                !breakdown?.length)),
          getAnnotations: async (
            { resource, metricId, filter, startTime, endTime },
            chartSignal,
          ) => {
            const placeScoped =
              id === AnnotationType.PlaceIcon ||
              id === AnnotationType.PlaceThumbnail ||
              id === AnnotationType.PlaceVersion;
            const selectedPlace = filter?.find(({ dimension }) => dimension === 'Place')?.values[0];
            const placeId = placeScoped ? Number(selectedPlace) || rootPlaceId : undefined;
            const request = {
              annotationType: id,
              resource: { type: ChartResourceType.Universe, id: resource.id },
              placeId,
              rootPlaceId: placeScoped ? rootPlaceId : undefined,
              startUtc: startTime,
              endUtc: endTime,
            };
            // Match the tooltip's campaign cache scope. Group changes must rehydrate
            // Ads activity, but should not invalidate the other universe events.
            const adsScope =
              id === AnnotationType.AdsActivity && scope.userId
                ? `${scope.userId}:${groupId ?? 'personal'}:${resource.id}`
                : undefined;
            const events = await client.fetchQuery({
              queryKey: ['analytics-sdui-events', scope, locale, request, adsScope],
              queryFn: async ({ signal }) => {
                const result = await fetchUniverseAnnotationEvents(request, translate, signal);
                if (adsScope) {
                  await hydrateAdsActivityDetails(client, result, adsScope, resource.id, signal);
                }
                return result;
              },
              staleTime: AnalyticsQueryStaleTime,
              retry: false,
            });
            if (!events.length || chartSignal?.aborted) {
              return [];
            }
            // A universe change is only relevant to metrics with similarity data
            // in this window. Don't query benchmarks for windows without changes.
            if (id === AnnotationType.Benchmark) {
              const query = {
                resourceType: ChartResourceType.Universe,
                resourceId: String(resource.id),
                metric: metricId,
                startTime,
                endTime,
              };
              const eligible = await client.fetchQuery({
                queryKey: ['analytics-sdui-similarity', scope, query],
                queryFn: ({ signal }) => hasSimilarityBenchmark(query, signal),
                staleTime: AnalyticsQueryStaleTime,
                retry: false,
              });
              if (!eligible) {
                return [];
              }
            }
            return events.flatMap((event) => {
              const start = event.startUtc.getTime();
              if (event.type !== id || !event.id || !Number.isFinite(start)) {
                return [];
              }
              // The tooltip subscribes only on hover. Keep its scoped preview with
              // the marker even if the unobserved thumbnail query is collected.
              const preview =
                adsScope && event.type === AnnotationType.AdsActivity
                  ? client.getQueryData<CampaignCreativePreview>(
                      recordedCampaignAdsQueryKey(adsScope, event.campaignId),
                    )
                  : undefined;
              const marker = universeEventMarker(
                event,
                translate,
                adsScope && preview ? { scope: adsScope, preview } : undefined,
              );
              return [{ id: event.id, start, ...marker }];
            });
          },
        })),
    [client, enableAds, groupId, locale, rootPlaceId, scope, translate],
  );
}
