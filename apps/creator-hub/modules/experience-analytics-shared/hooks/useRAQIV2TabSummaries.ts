import { useMemo } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { hashKey, useQueries } from '@tanstack/react-query';
import type { ChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { getResponseFromError } from '@modules/clients/utils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import { adaptAllRaqiV2SeriesWithComparisonAndSummary } from '../adapters/genericRAQIV2ChartAdapterWithComparison';
import {
  summaryRendersComparisonChip,
  type RAQIV2SummarySpec,
} from '../adapters/genericRAQIV2ChartSummaryAdapter';
import getAnalyticsMetricDisplayConfig from '../constants/AnalyticsMetricDisplayConfig';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { ComparisonConfig } from '../types/ComparisonConfig';
import {
  getTelemetryMetricNameFromMetricLike,
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
} from '../types/ComputedMetric';
import type {
  ChartOverlays,
  ComparisonOverlay,
  default as RAQIV2ChartSpec,
} from '../types/RAQIV2ChartSpec';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import combineRAQIV2QueryResponses from '../utils/combineRAQIV2QueryResponses';
import getFetchComparison from '../utils/getFetchComparison';
import { hasMetricFanoutBreakdown } from '../utils/isMetricFanoutDimension';
import type {
  MakeRAQIV2RequestOptions,
  RAQIV2CombinedAPIClientWrapper,
} from '../utils/makeRAQIV2Request';
import resolveComparisonConfig from '../utils/resolveComparisonConfig';
import { resolveRAQIV2RequestOptions } from '../utils/resolveRAQIV2RequestOptions';
import shouldFetchChartPeriodSummary from '../utils/shouldFetchChartPeriodSummary';
import { makeValidatedRAQIV2Request } from './useRAQIV2RequestUtils';
import useRAQIV2TranslationDependencies from './useRAQIV2TranslationDependencies';
import useTabSummaryLoadTelemetry, {
  type TabSummaryQueryStatus,
  type TabSummaryTelemetryEntry,
} from './useTabSummaryLoadTelemetry';

export type RAQIV2TabSummaryState = GenericChartState & {
  summaryItems: ChartSummaryItemSpec[];
};

export type RAQIV2TabSummaryRequest<TTabKey extends string | number> = {
  key: TTabKey;
  spec: RAQIV2ChartSpec;
  summarySpec: RAQIV2SummarySpec;
  /** The tab chart's predefined key, reported in tab-label summary telemetry. */
  componentKey?: string;
  comparison?: ComparisonConfig;
  overlays?: ChartOverlays;
  ignoreCache?: boolean;
  inRoundedComparisonChipContext?: boolean;
};

type ResolvedTabSummaryRequest<TTabKey extends string | number> =
  RAQIV2TabSummaryRequest<TTabKey> & {
    client: RAQIV2CombinedAPIClientWrapper;
    comparisonOverlay?: ComparisonOverlay;
    requestSpec: RAQIV2ChartSpec;
    requestOptions: MakeRAQIV2RequestOptions;
    showComparisonChip: boolean;
    queryKey: readonly unknown[];
  };

type TabSummaryQueriesResult<TTabKey extends string | number> = {
  summaries: ReadonlyMap<TTabKey, RAQIV2TabSummaryState>;
  statuses: readonly TabSummaryQueryStatus[];
};

const useRAQIV2TabSummaries = <TTabKey extends string | number>(
  requests: readonly RAQIV2TabSummaryRequest<TTabKey>[],
): ReadonlyMap<TTabKey, RAQIV2TabSummaryState> => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { isEligible } = useAnalyticsRequestEligibility();
  const { client: cachedClient } = useRAQIV2Client(false);
  const { client: uncachedClient } = useRAQIV2Client(true);

  const resolvedRequests = useMemo<ResolvedTabSummaryRequest<TTabKey>[]>(
    () =>
      requests.map((request) => {
        const resolvedComparison = resolveComparisonConfig(request.comparison);
        const comparisonOverlay = (request.overlays ?? request.spec.overlays)?.find(
          (overlay): overlay is ComparisonOverlay => overlay.type === 'comparison',
        );
        const showComparisonChip =
          resolvedComparison.chip && summaryRendersComparisonChip(request.summarySpec);
        const requestSpec =
          request.summarySpec.totalSummaryTypes.length === 0 ||
          hasMetricFanoutBreakdown(request.spec.breakdown)
            ? request.spec
            : { ...request.spec, breakdown: undefined, limit: undefined };
        const fillMissingDatapoints = isComputedMetric(request.spec.metric)
          ? false
          : getAnalyticsMetricDisplayConfig(getUIMetricFromAtomicMetricLike(request.spec.metric))
              .fillMissingDatapoints;
        const client = request.ignoreCache ? uncachedClient : cachedClient;
        const requestOptions = resolveRAQIV2RequestOptions(requestSpec, {
          fetchTotalSeries: false,
          fetchComparison: getFetchComparison(
            showComparisonChip,
            request.spec.granularity,
            resolvedComparison.rangePolicy,
            comparisonOverlay?.relativeOffset,
            comparisonOverlay?.customStartDate,
          ),
          allowComparisonWithBreakdown: showComparisonChip,
          fillMissingDatapoints,
          // Match the full chart so inactive labels show the same backend
          // period value that appears once the tab is selected.
          fetchPeriodSummary: shouldFetchChartPeriodSummary(request.spec, request.summarySpec),
        });

        return {
          ...request,
          client,
          comparisonOverlay,
          requestSpec,
          requestOptions,
          showComparisonChip,
          queryKey: [
            'RAQIV2TabSummary',
            request.key,
            requestSpec,
            requestOptions,
            request.ignoreCache ?? false,
          ],
        };
      }),
    [cachedClient, requests, uncachedClient],
  );

  const combine = useMemo(
    () =>
      (results: UseQueryResult<RAQIV2QueryResponses>[]): TabSummaryQueriesResult<TTabKey> => {
        const summaries = new Map<TTabKey, RAQIV2TabSummaryState>(
          results.map((result, index) => {
            const request = resolvedRequests[index];
            const { response, comparisonResponse, periodSummary, comparisonPeriodSummary } =
              combineRAQIV2QueryResponses(result.data ?? { response: null });
            const summaryItems = adaptAllRaqiV2SeriesWithComparisonAndSummary(
              {
                response,
                translationDependencies,
                granularity: request.spec.granularity,
                spec: request.spec,
              },
              request.summarySpec,
              comparisonResponse,
              {
                numberContextMetadata: {
                  chartSpec: request.spec,
                  inRoundedComparisonChipContext: request.inRoundedComparisonChipContext,
                },
                relativeOffset: request.comparisonOverlay?.relativeOffset,
                customStartDate: request.comparisonOverlay?.customStartDate,
                showComparisonChip: request.showComparisonChip,
                periodSummary,
                comparisonPeriodSummary,
              },
            ).summary;

            return [
              request.key,
              {
                isDataLoading: result.isPending,
                isResponseFailed: result.isError,
                isUserForbidden:
                  result.isError &&
                  getResponseFromError(result.error)?.status === HttpStatusCodes.FORBIDDEN,
                error: result.error instanceof Error ? result.error : null,
                summaryItems,
              },
            ];
          }),
        );
        const statuses = results.map((result, index): TabSummaryQueryStatus => {
          const summary = summaries.get(resolvedRequests[index].key);
          return {
            isPending: result.isPending,
            isFetching: result.isFetching,
            isError: result.isError,
            isUserForbidden: summary?.isUserForbidden ?? false,
            error: summary?.error ?? null,
            hasSummaryItems: (summary?.summaryItems.length ?? 0) > 0,
          };
        });
        return { summaries, statuses };
      },
    [resolvedRequests, translationDependencies],
  );

  const { summaries, statuses } = useQueries({
    queries: resolvedRequests.map((request) => ({
      queryKey: request.queryKey,
      queryFn: () =>
        makeValidatedRAQIV2Request(request.requestSpec, request.client, request.requestOptions),
      enabled: isEligible && !request.requestSpec.resource.isLoading,
    })),
    combine,
  });

  const telemetryEntries = useMemo(
    () =>
      resolvedRequests.map((request, index): TabSummaryTelemetryEntry => {
        const { resource } = request.requestSpec;
        return {
          key: request.key,
          queryHash: hashKey(request.queryKey),
          isEnabled: isEligible && !resource.isLoading,
          ignoreCache: request.ignoreCache ?? false,
          metric: getTelemetryMetricNameFromMetricLike(request.spec.metric),
          componentKey: request.componentKey,
          universeId: resource.type === ChartResourceType.Universe ? resource.id : undefined,
          status: statuses[index],
        };
      }),
    [isEligible, resolvedRequests, statuses],
  );
  useTabSummaryLoadTelemetry(telemetryEntries);

  return summaries;
};

export default useRAQIV2TabSummaries;
