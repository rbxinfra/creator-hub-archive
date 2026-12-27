import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  AnalyticsQueryGatewayAPIBreakdownValue,
  AnalyticsQueryGatewayAPIQueryResult,
  CoreQueryFilter,
} from '../client/gatewayClient';
import { planNamespacedDimensionsForMetrics } from '../client/resolveNamespacedDimensions';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import {
  requireAnalyticsGatewayClient,
  useAnalyticsGatewayClient,
} from '../host/useAnalyticsGatewayClient';
import { useSurfaceQueryReadiness } from '../state/AnalyticsSurfaceStateScope';
import type { DimensionMetadata, MetricMetadata } from '../types/metadata';
import {
  AnalyticsDimensionValueType,
  AnalyticsGranularity,
  type AnalyticsChartResource,
} from '../types/protocol';
import {
  getComparisonRange,
  type CoreComparisonRangeSpec,
  type CoreComparisonRangeTimeSpec,
} from '../utils/comparisonRange';
import { resolveApiMetricFromMeta } from '../utils/metricVariant';
import {
  coreChartQueryPolicy,
  getSemanticAnalyticsQueryRequest,
  isAnalyticsAbortError,
  RaqiV2QueryKeyRoot,
  toCoreAnalyticsQueryError,
  type AnalyticsQueryError,
} from './queryPolicy';
import { getQuerySourceId } from './querySourceId';
import { buildSnappedTimeSpec, resolveQueryComparison } from './queryWindow';
import {
  combineAnalyticsQueryResponses,
  cleanDimensionValueScopingFilters,
  determineLatestAvailableTime,
  executeWithPeriodSummaries,
  fillMissingDataPointsForResponses,
  isPeriodSummaryResource,
  isSupportedFillGranularity,
  mergeDimensionValuesResponse,
  normalizeTotalSeries,
  type CoreAnalyticsQueryResponses,
  type CoreCombinedAnalyticsQueryResponses,
} from './responseTransforms';
import {
  AnalyticsValidationError,
  AnalyticsValidationErrorType,
  validateCoreAnalyticsRequest,
} from './validateRequest';

const CORE_QUERY_KEY_PREFIX = 'core';

// Ranked dimensions are valid host UI inputs, not gateway wire dimensions. Passing the
// underlying dimension instead would also be incorrect for a breakdown: it drops ranking,
// the configured lookback, and the synthetic Other series.
const findRankedInput = (
  breakdown: readonly string[] | undefined,
  filter: readonly CoreQueryFilter[] | undefined,
  isRanked: (id: string) => boolean,
) => {
  const dimension = breakdown?.find(isRanked);
  if (dimension !== undefined) {
    return { dimension, type: AnalyticsValidationErrorType.UnsupportedBreakdown };
  }
  const entry = filter?.find((f) => isRanked(f.dimension));
  return (
    entry && { dimension: entry.dimension, type: AnalyticsValidationErrorType.UnsupportedFilter }
  );
};

const rankedInputError = (metric: string, input: ReturnType<typeof findRankedInput>) =>
  input
    ? new AnalyticsValidationError(
        input.type,
        `Dimension ${input.dimension} requires a Top-N query planner; the standard gateway hook cannot execute it for metric ${metric}.`,
        metric,
        input.dimension,
      )
    : undefined;

export type CoreStandardAnalyticsQueryInput = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  /** Supply metadata for UI-only dimensions in breakdowns and filters. Core does not import the host's catalog. */
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly fetchTotalSeries?: boolean;
  readonly fetchComparison?: Omit<CoreComparisonRangeSpec, 'granularity'>;
  readonly fetchPeriodSummary?: boolean;
  readonly periodSummaryOnly?: boolean;
  readonly comparisonRetentionDays?: number;
  readonly fillMissingDatapoints?: boolean;
  readonly enabled?: boolean;
};

export type CoreStandardAnalyticsQueryResult = {
  readonly effectiveTimeSpec: CoreComparisonRangeTimeSpec;
  readonly effectiveComparison?: CoreComparisonRangeSpec;
  readonly data: CoreCombinedAnalyticsQueryResponses | null;
  readonly rawResponses: CoreAnalyticsQueryResponses | null;
  readonly isDataLoading: boolean;
  readonly isResponseFailed: boolean;
  readonly isUserForbidden: boolean;
  readonly error: unknown;
  readonly queryError: AnalyticsQueryError | null;
  readonly refresh: () => void;
};

/** Both single-window and comparator reads must validate UI inputs before stripping variant filters. */
export const planCoreStandardMetric = ({
  metricMeta,
  dimensionMetaById,
  granularity,
  filter,
  breakdown,
}: Pick<
  CoreStandardAnalyticsQueryInput,
  'metricMeta' | 'dimensionMetaById' | 'granularity' | 'filter' | 'breakdown'
>) => {
  const mapping = metricMeta.apiMapping;
  const fanoutDimension = mapping.kind === 'direct' ? undefined : mapping.dimension;
  const validationError =
    validateCoreAnalyticsRequest({
      request: { metric: metricMeta.id, granularity, filter, breakdown },
      metricMeta:
        fanoutDimension && !metricMeta.supportedDimensions.includes(fanoutDimension)
          ? {
              ...metricMeta,
              supportedDimensions: [...metricMeta.supportedDimensions, fanoutDimension],
            }
          : metricMeta,
      resolveDimensionMeta: (dim) => dimensionMetaById[dim],
    })[0] ??
    rankedInputError(
      metricMeta.id,
      findRankedInput(
        breakdown,
        filter,
        (id) => dimensionMetaById[id]?.pseudoDimensionConfig?.type === 'TopNBreakdown',
      ),
    );
  const fanoutFilterEntry = filter?.find(
    (f) => f.dimension === fanoutDimension && f.values.length > 0,
  );
  const apiMetric = resolveApiMetricFromMeta(metricMeta, {
    percentile: mapping.kind === 'percentileFanout' ? fanoutFilterEntry?.values[0] : undefined,
    aggregationType:
      mapping.kind === 'aggregationFanout' ? fanoutFilterEntry?.values[0] : undefined,
  });
  const backendFilters = filter?.filter((f) => f.dimension !== fanoutDimension);
  return {
    validationError,
    apiMetric,
    fanoutFilterEntry,
    filterList: backendFilters?.length ? backendFilters : undefined,
  };
};

const resolveFanoutVariantEntries = ({
  metricMeta,
  fanoutDimension,
  fanoutFilterValues,
  dimensionMetaById,
}: {
  readonly metricMeta: MetricMetadata;
  readonly fanoutDimension: string;
  readonly fanoutFilterValues?: readonly string[];
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
}): {
  readonly entries: ReadonlyArray<readonly [string, string]>;
  readonly totalSeriesMetric?: string;
} => {
  if (metricMeta.apiMapping.kind === 'direct') {
    return { entries: [] };
  }
  const variantMap: Readonly<Partial<Record<string, string>>> =
    metricMeta.apiMapping.kind === 'percentileFanout'
      ? metricMeta.apiMapping.byPercentileType
      : metricMeta.apiMapping.byAggregationType;
  const pseudoConfig = dimensionMetaById[fanoutDimension]?.pseudoDimensionConfig;
  const candidateKeys =
    fanoutFilterValues && fanoutFilterValues.length > 0
      ? fanoutFilterValues
      : pseudoConfig?.type === 'MetricFanout'
        ? pseudoConfig.supportedDimensionValues
        : Object.keys(variantMap);

  const entries = candidateKeys.flatMap((variantKey): Array<readonly [string, string]> => {
    const mappedMetric = variantMap[variantKey];
    return mappedMetric ? [[variantKey, mappedMetric]] : [];
  });
  const totalSeriesMetric = fanoutFilterValues?.length
    ? entries[0]?.[1]
    : pseudoConfig?.type === 'MetricFanout'
      ? variantMap[pseudoConfig.totalSeries]
      : undefined;

  return { entries, totalSeriesMetric };
};

export const useCoreAnalyticsQuery = (
  input: CoreStandardAnalyticsQueryInput,
): CoreStandardAnalyticsQueryResult => {
  const host = useOptionalAnalyticsHost();
  const client = useAnalyticsGatewayClient();
  const gatewayCacheId = getQuerySourceId(client);
  const {
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown,
    filter,
    limit,
    fetchTotalSeries = false,
    fetchComparison: comparisonWindow,
    fetchPeriodSummary = false,
    periodSummaryOnly: preferPeriodSummaryOnly = false,
    comparisonRetentionDays,
    fillMissingDatapoints,
    enabled = true,
  } = input;

  const { isActive, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled && resource.isLoading !== true && resource.id > 0,
  );
  const fanoutDimension =
    metricMeta.apiMapping.kind === 'direct' ? undefined : metricMeta.apiMapping.dimension;
  const hasFanoutBreakdown = !!fanoutDimension && !!breakdown?.includes(fanoutDimension);
  const hasDurationWindow =
    granularity === AnalyticsGranularity.None &&
    Boolean(breakdown?.some((dim) => dimensionMetaById[dim]?.isDurationBucket));
  const shouldFill =
    (fillMissingDatapoints ?? Boolean(metricMeta.fillMissingDatapoints)) &&
    isSupportedFillGranularity(granularity);
  const wantsSummary =
    fetchPeriodSummary &&
    metricMeta.supportsPeriodSummary &&
    isPeriodSummaryResource(resource) &&
    (!breakdown?.length || fetchTotalSeries) &&
    !hasFanoutBreakdown;
  // Without a period-summary request, inactive tabs need the series to compute their
  // label. Use the same query key as the active tab so selection reuses that series.
  const periodSummaryOnly =
    preferPeriodSummaryOnly &&
    granularity !== AnalyticsGranularity.None &&
    wantsSummary &&
    Boolean(client?.getPeriodSummary);
  const regularTimeSpec = useMemo(
    () => buildSnappedTimeSpec(timeSpec, timeSpec.snapGranularity ?? granularity),
    [timeSpec, granularity],
  );
  // Two hosts can supply different API mappings for the same public metric ID. Conversely,
  // translating a label or adding an unrelated dimension must not invalidate query data.
  const dimensionPolicy = Object.fromEntries(
    [...new Set([...(breakdown ?? []), ...(filter?.map((entry) => entry.dimension) ?? [])])].map(
      (id) => {
        const meta = dimensionMetaById[id];
        return [
          id,
          {
            isDurationBucket: meta?.isDurationBucket,
            pseudoDimensionConfig: meta?.pseudoDimensionConfig,
            values: meta?.values?.map(({ value, filterSupported }) => ({ value, filterSupported })),
          },
        ];
      },
    ),
  );
  const query = useQuery<{
    responses: CoreAnalyticsQueryResponses;
    partial: boolean;
    effectiveTimeSpec: CoreComparisonRangeTimeSpec;
    effectiveComparison?: CoreComparisonRangeSpec;
  }>({
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      CORE_QUERY_KEY_PREFIX,
      { scope: host?.queryScopeKey ?? null, gatewayId: gatewayCacheId },
      getSemanticAnalyticsQueryRequest({
        resource,
        metric: {
          id: metricMeta.id,
          apiMapping: metricMeta.apiMapping,
          valueType: metricMeta.valueType,
          supportedGranularities: metricMeta.supportedGranularities,
          supportedDimensions: metricMeta.supportedDimensions,
        },
        timeSpec: hasDurationWindow ? timeSpec : regularTimeSpec,
        granularity,
        breakdown: breakdown?.length ? breakdown : undefined,
        filter: filter?.length ? filter : undefined,
        limit,
      }),
      dimensionPolicy,
      {
        fetchTotalSeries: !!breakdown?.length && fetchTotalSeries,
        fetchComparison: comparisonWindow && {
          relativeOffset: comparisonWindow.relativeOffset,
          customStartDate: comparisonWindow.customStartDate,
          comparisonRetentionDays,
        },
        wantsSummary,
        periodSummaryOnly,
        shouldFill,
      },
    ],
    enabled: isActive,
    subscribed: isActive,
    ...coreChartQueryPolicy,
    // A host-wide keepPreviousData default must not pair the old window/series with new filters.
    placeholderData: undefined,
    staleTime: (entry) => (entry.state.data?.partial ? 0 : coreChartQueryPolicy.staleTime),
    queryFn: async ({ signal }) => {
      requireAnalyticsGatewayClient(client);

      const { validationError, apiMetric, fanoutFilterEntry, filterList } =
        planCoreStandardMetric(input);
      if (validationError) {
        throw validationError;
      }
      const breakdownWithoutFanout = fanoutDimension
        ? breakdown?.filter((dim) => dim !== fanoutDimension)
        : breakdown;
      const backendBreakdownList =
        breakdownWithoutFanout && breakdownWithoutFanout.length > 0
          ? [...breakdownWithoutFanout]
          : undefined;
      const fullBreakdownList = breakdown && breakdown.length > 0 ? [...breakdown] : undefined;

      const fanoutBreakdownPlan =
        hasFanoutBreakdown && fanoutDimension !== undefined
          ? resolveFanoutVariantEntries({
              metricMeta,
              fanoutDimension,
              fanoutFilterValues: fanoutFilterEntry?.values,
              dimensionMetaById,
            })
          : undefined;
      const totalApiMetric = fanoutBreakdownPlan?.totalSeriesMetric ?? apiMetric;
      const queriedApiMetrics =
        fanoutBreakdownPlan && fanoutBreakdownPlan.entries.length > 0
          ? [...new Set([...fanoutBreakdownPlan.entries.map(([, m]) => m), totalApiMetric])]
          : [apiMetric];

      let partial = false;
      const onPartialFailure = () => {
        partial = true;
      };
      const optional = async <T>(read: Promise<T>): Promise<T | undefined> => {
        try {
          return await read;
        } catch (error) {
          if (signal.aborted || isAnalyticsAbortError(error)) {
            throw error;
          }
          onPartialFailure();
          return undefined;
        }
      };
      const fetchMetadata = () =>
        optional(client.getMetricMetadata({ metrics: queriedApiMetrics }, signal));
      const snappedTimeSpec = hasDurationWindow
        ? buildSnappedTimeSpec(
            timeSpec,
            AnalyticsGranularity.OneDay,
            determineLatestAvailableTime((await fetchMetadata()) ?? null),
          )
        : regularTimeSpec;
      const fetchComparison = resolveQueryComparison(
        snappedTimeSpec,
        granularity,
        comparisonWindow,
        comparisonRetentionDays,
      );

      const executeSingleMetricWindow = async (
        targetMetric: string,
        windowStart: Date,
        windowEnd: Date,
        windowBreakdown: string[] | undefined,
      ): Promise<AnalyticsQueryGatewayAPIQueryResult> =>
        client.query(
          {
            resource,
            metric: targetMetric,
            granularity,
            startTime: windowStart,
            endTime: windowEnd,
            breakdown: windowBreakdown,
            filter: filterList,
            limit,
          },
          signal,
        );

      const executeWindow = async (
        windowStart: Date,
        windowEnd: Date,
        windowBreakdown: string[] | undefined,
        useFanoutVariants: boolean,
        fallbackMetric: string,
      ): Promise<AnalyticsQueryGatewayAPIQueryResult> => {
        if (
          !useFanoutVariants ||
          !fanoutBreakdownPlan ||
          fanoutBreakdownPlan.entries.length === 0 ||
          fanoutDimension === undefined
        ) {
          return executeSingleMetricWindow(fallbackMetric, windowStart, windowEnd, windowBreakdown);
        }

        const variantResults = await Promise.all(
          fanoutBreakdownPlan.entries.map(async ([variantValue, variantMetric]) => {
            const res = await executeSingleMetricWindow(
              variantMetric,
              windowStart,
              windowEnd,
              windowBreakdown,
            );
            return (res.values ?? []).map((series) => ({
              ...series,
              breakdownValue: [
                ...(series.breakdownValue ?? []),
                { dimension: fanoutDimension, value: variantValue },
              ],
            }));
          }),
        );

        return { values: variantResults.flat() };
      };

      const executePair = async (
        windowBreakdown: string[] | undefined,
        useFanoutVariants: boolean,
        targetMetric: string,
      ) => {
        const comparisonRange = fetchComparison
          ? getComparisonRange(
              snappedTimeSpec,
              fetchComparison.granularity,
              fetchComparison.relativeOffset,
              fetchComparison.customStartDate,
            )
          : undefined;

        const [result, comparisonResult] = await Promise.all([
          executeWindow(
            snappedTimeSpec.startTime,
            snappedTimeSpec.endTime,
            windowBreakdown,
            useFanoutVariants,
            targetMetric,
          ),
          comparisonRange
            ? optional(
                executeWindow(
                  comparisonRange.comparisonStartDate,
                  comparisonRange.comparisonEndDate,
                  windowBreakdown,
                  useFanoutVariants,
                  targetMetric,
                ),
              )
            : Promise.resolve(undefined),
        ]);

        return { result, comparisonResult };
      };

      const preservedDurationDims = backendBreakdownList?.filter(
        (dim) => dimensionMetaById[dim]?.isDurationBucket ?? false,
      );
      const shouldFetchSeparateTotal =
        fetchTotalSeries &&
        Boolean(fullBreakdownList && fullBreakdownList.length > 0) &&
        (preservedDurationDims?.length ?? 0) < (fullBreakdownList?.length ?? 0);

      const summaryPlan = wantsSummary
        ? {
            request: {
              resource,
              timeSpec: snappedTimeSpec,
              filter: filterList,
              limit,
            },
            metric: totalApiMetric,
            comparison: fetchComparison,
          }
        : undefined;

      const responses = await executeWithPeriodSummaries({
        plan: summaryPlan,
        client,
        noneGranularity: AnalyticsGranularity.None,
        periodSummaryOnly,
        signal,
        onPartialFailure,
        execute: async () => {
          const [mainResponse, total, metricMetadata] = await Promise.all([
            executePair(backendBreakdownList, hasFanoutBreakdown, apiMetric),
            shouldFetchSeparateTotal
              ? optional(
                  executePair(
                    preservedDurationDims && preservedDurationDims.length > 0
                      ? preservedDurationDims
                      : undefined,
                    false,
                    totalApiMetric,
                  ),
                )
              : Promise.resolve(undefined),
            shouldFill ? fetchMetadata() : undefined,
          ]);
          const keepBucket = (dim: string) => preservedDurationDims?.includes(dim) ?? false;
          const totalResponse = total && {
            result: normalizeTotalSeries(total.result, keepBucket),
            comparisonResult:
              total.comparisonResult && normalizeTotalSeries(total.comparisonResult, keepBucket),
          };

          if (shouldFill) {
            return fillMissingDataPointsForResponses({
              timeSpec: snappedTimeSpec,
              metricMetadata: metricMetadata ?? null,
              mainResponse,
              totalResponse,
              fetchComparison,
              granularity,
              metrics: queriedApiMetrics,
              resolveValueType: () => metricMeta.valueType,
              onMismatchError: (msg) => host?.onError?.(new Error(msg)),
            });
          }

          return {
            response: mainResponse.result,
            comparisonResponse: mainResponse.comparisonResult,
            totalSeriesResponse: totalResponse?.result ?? undefined,
            totalSeriesComparisonResponse: totalResponse?.comparisonResult,
          };
        },
      });
      return {
        responses,
        partial,
        effectiveTimeSpec: snappedTimeSpec,
        effectiveComparison: fetchComparison,
      };
    },
  });

  // A disabled observer can still read a cached result for the provisional dates.
  const data = isWaitingForDates ? undefined : query.data;
  const error = isWaitingForDates ? null : query.error;
  const isCancelled = isAnalyticsAbortError(error);
  const combined = useMemo(
    () => (data && !isCancelled ? combineAnalyticsQueryResponses(data.responses) : null),
    [data, isCancelled],
  );

  const { refetch } = query;
  const refresh = useCallback(() => {
    if (isActive) {
      void refetch();
    }
  }, [isActive, refetch]);

  const queryError =
    !isWaitingForDates && query.isError && !isCancelled ? toCoreAnalyticsQueryError(error) : null;
  return {
    effectiveTimeSpec: data?.effectiveTimeSpec ?? regularTimeSpec,
    effectiveComparison: data?.effectiveComparison,
    data: combined,
    rawResponses: isCancelled ? null : (data?.responses ?? null),
    isDataLoading:
      isWaitingForDates || (isActive && (isCancelled || query.isPending || query.isFetching)),
    isResponseFailed: queryError !== null,
    isUserForbidden: queryError?.kind === 'forbidden',
    queryError,
    error: isCancelled ? null : error,
    refresh,
  };
};

export const useCoreDimensionValues = ({
  resource,
  dimensionMeta,
  dimensionMetaById,
  contextApiMetrics,
  startTime,
  endTime,
  filter,
  enabled = true,
}: {
  readonly resource: AnalyticsChartResource;
  readonly dimensionMeta: DimensionMetadata;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly contextApiMetrics: readonly string[];
  readonly startTime: Date;
  readonly endTime: Date;
  readonly filter?: readonly CoreQueryFilter[];
  readonly enabled?: boolean;
}): {
  readonly values: AnalyticsQueryGatewayAPIBreakdownValue[] | undefined;
  readonly isDataLoading: boolean;
  readonly queryError: AnalyticsQueryError | null;
} => {
  const host = useOptionalAnalyticsHost();
  const client = useAnalyticsGatewayClient();
  const gatewayCacheId = getQuerySourceId(client);
  const isDynamic =
    dimensionMeta.valueType === AnalyticsDimensionValueType.Dynamic ||
    dimensionMeta.valueType === AnalyticsDimensionValueType.DynamicWithPreset;

  // Fanout selectors choose chart metric variants; they are not gateway dimensions.
  // Option lookups already receive their wire metrics through contextApiMetrics.
  const cleanedScopingFilters = cleanDimensionValueScopingFilters(
    filter?.filter(
      ({ dimension }) =>
        dimensionMetaById[dimension]?.pseudoDimensionConfig?.type !== 'MetricFanout',
    ),
    dimensionMeta.id,
  );
  const rankedInput = findRankedInput(
    [dimensionMeta.id],
    cleanedScopingFilters,
    (id) =>
      (id === dimensionMeta.id ? dimensionMeta : dimensionMetaById[id])?.pseudoDimensionConfig
        ?.type === 'TopNBreakdown',
  );

  const { isActive, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled &&
      isDynamic &&
      resource.isLoading !== true &&
      resource.id > 0 &&
      contextApiMetrics.length > 0,
  );

  const namespacePlan = planNamespacedDimensionsForMetrics(
    dimensionMeta.id,
    dimensionMeta.namespacesByMetric,
    contextApiMetrics,
  );
  const query = useQuery<AnalyticsQueryGatewayAPIBreakdownValue[] | null>({
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      CORE_QUERY_KEY_PREFIX,
      'dimensionValues',
      { scope: host?.queryScopeKey ?? null, gatewayId: gatewayCacheId },
      { id: resource.id, type: resource.type },
      dimensionMeta.id,
      namespacePlan,
      contextApiMetrics,
      startTime.getTime(),
      endTime.getTime(),
      cleanedScopingFilters,
      rankedInput,
    ],
    enabled: isActive,
    subscribed: isActive,
    ...coreChartQueryPolicy,
    queryFn: async ({ signal }) => {
      requireAnalyticsGatewayClient(client);
      const error = rankedInputError(contextApiMetrics[0], rankedInput);
      if (error) {
        throw error;
      }
      if ('error' in namespacePlan) {
        throw new Error(namespacePlan.error);
      }
      const { values: responseValues } = await client.getDimensionValues(
        {
          resource,
          metrics: [...contextApiMetrics],
          dimension: dimensionMeta.id,
          namespacesByMetric: dimensionMeta.namespacesByMetric,
          startTime,
          endTime,
          filter: cleanedScopingFilters ? [...cleanedScopingFilters] : undefined,
        },
        signal,
      );
      return mergeDimensionValuesResponse(responseValues, dimensionMeta.id);
    },
  });

  return {
    values: isWaitingForDates ? undefined : (query.data ?? undefined),
    isDataLoading: isWaitingForDates || (isActive && (query.isPending || query.isFetching)),
    queryError:
      !isWaitingForDates && query.isError && !isAnalyticsAbortError(query.error)
        ? toCoreAnalyticsQueryError(query.error)
        : null,
  };
};
