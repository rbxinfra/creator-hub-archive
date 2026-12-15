import {
  NodeType as AceNodeType,
  ResourceType as AceResourceType,
} from '@rbx/client-analytics-query-gateway/v1';
import {
  type TRAQIV2APIMetric,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
  type TRAQIV2UIMetricFanoutDimensionValues,
  type TUIPseudoDimensionMetricFanoutConfig,
  type TUIPseudoDimensionTopNBreakdownConfig,
  RAQIV2AggregationType,
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
  RAQIV2MetricToSupportedDimensions,
  RAQIV2PercentileType,
  RAQIV2UIPseudoDimension,
  RAQIV2UIPseudoDimensionType,
  getConfiguredAPIMetricFromUIMetric as getAPIMetricFromUIMetric,
} from '@rbx/creator-analytics/configured';
import {
  buildSnappedTimeSpec,
  determineLatestAvailableTime,
  fillMissingDataPointsForResponses,
  isSupportedFillGranularity as isSupportedGranularityForFillMissingDatapoints,
  normalizeTotalSeries,
} from '@rbx/creator-analytics/core';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type {
  AnalyticsQueryGatewayExecuteDagRequest,
  AnalyticsQueryGatewayAPIQueryResult as RAQIV2QueryResult,
  AnalyticsQueryGatewayPeriodSummary,
  AnalyticsQueryGatewayPeriodSummaryMethod,
  AnalyticsQueryGatewayGetDimensionValuesRequest as RAQIV2GetDimensionValuesRequest,
  AnalyticsQueryGatewayAPIDimensionValuesResult as RAQIV2DimensionValuesResult,
  AnalyticsQueryGatewayGetMetricMetadataRequest as RAQIV2GetMetricMetadataRequest,
  AnalyticsQueryGatewayAPIMetricMetadataResult as RAQIV2MetricMetadataResult,
} from '@modules/clients/analytics/analyticsQueryGateway';
import { AnalyticsQueryGatewayAPIFilterOperation as RAQIV2FilterOperation } from '@modules/clients/analytics/analyticsQueryGateway';
import type { AnalyticsQueryGatewayClientWrapper } from '@modules/clients/analytics/analyticsQueryGateway';
import type {
  QueryFilter as RAQIV2APIQueryFilter,
  TQueryFilter as RAQIV2QueryFilter,
} from '@modules/clients/analytics/analyticsRAQIShared';
import {
  mapChartResourceTypeToTargetResourceType,
  type RAQIV2CombinedAPIQueryRequest,
} from '@modules/clients/analytics/analyticsRAQIShared';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  getPeriodSummaryBaseMetricForL7,
  isIdentityFormulaComputedMetric,
} from '../chartConfigurator/l7MetricMapping';
import getAnalyticsMetricDisplayConfig from '../constants/AnalyticsMetricDisplayConfig';
import type { TComparisonOffset } from '../constants/comparisonOffset';
import type { TDurationBucketDimension } from '../constants/RAQIV2DurationBucketDimensions';
import { isDurationBucketDimension } from '../constants/RAQIV2DurationBucketDimensions';
import { DEFAULT_COMPARISON_CONFIG, type ComparisonRangePolicy } from '../types/ComparisonConfig';
import {
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
  isCustomEventsAtomicMetricLike,
  type AtomicMetricLike,
  type ComputedMetric,
  type MetricLike,
} from '../types/ComputedMetric';
import type {
  ExactRAQIV2UIQueryRequest,
  RAQIV2CombinedUIQueryRequest,
  RAQIV2CombinedUIQueryRequestWithoutMetric,
  RAQIV2UIQueryRequest,
} from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';
import {
  buildComputedMetricDag,
  MAIN_OUTPUT_NODE_ID,
} from './computedMetrics/buildComputedMetricDag';
import { executeWithPeriodSummaries } from './executeWithPeriodSummaries';
import getComparisonRange, {
  FetchComparisonSeriesMode,
  type ComparisonRangeSpec,
} from './getComparisonRange';
import { getUIMetric } from './getUIMetric';
import isComparisonRangeAllowed from './isComparisonRangeAllowed';
import isCumulativeComparison from './isCumulativeComparison';
import makeACERequest from './makeACERequest';
import makeTopNRankAceRequest from './makeTopNRankAceRequest';
import {
  buildVariantBreakdownSpec,
  getMetricFanoutDimensionInfo,
  getStableVariantKey,
  getVariantKind,
  isMetricVariantFanout,
  splitMetricVariantFromBreakdown,
  type MetricFanoutDimensionInfo,
  type MetricVariant,
} from './metricVariant';
import { resolveOtherSeriesSelection, withoutOtherSeriesSelection } from './otherSeriesSelection';
import sliceRAQIV2QueryResultByTimeRange from './sliceRAQIV2QueryResultByTimeRange';
import { processUngroupedOtherResponse } from './topNResponseUtils';
import { RAQIV2ValidationError, RAQIV2ValidationErrorType } from './validateRAQIV2Request';

export { FetchComparisonSeriesMode } from './getComparisonRange';

export type FetchComparisonOptions = ComparisonRangeSpec & {
  mode: FetchComparisonSeriesMode;
  /**
   * Applies to all consumers of the comparison response, including summary
   * chips and in-chart series. Defaults to `shortRangeOnly`.
   */
  rangePolicy?: ComparisonRangePolicy;
};

type RAQIV2QueryResultWithComparison = {
  result: RAQIV2QueryResult | null;
  comparisonResult?: RAQIV2QueryResult;
};

const catchRequestFail = async <T>(
  promise: Promise<T>,
  onPartialFailure?: () => void,
): Promise<T | null> =>
  promise.catch(() => {
    onPartialFailure?.();
    return null;
  });

export type RAQIV2CombinedAPIClientWrapper = {
  platformGatewayRAQIClient: AnalyticsQueryGatewayClientWrapper;
  signal?: AbortSignal;
};

type RAQIV2RequestExecutionOptions = {
  /** Optional enrichment failed; keep the primary data but allow recovery on the next fetch. */
  onPartialFailure?: () => void;
};

type CombinedAPIClientWrapper = RAQIV2CombinedAPIClientWrapper & RAQIV2RequestExecutionOptions;

export type RAQIV2PeriodSummary = AnalyticsQueryGatewayPeriodSummary;
export type RAQIV2PeriodSummaryMethod = AnalyticsQueryGatewayPeriodSummaryMethod;

const timeSpecToQueryTime = (
  request: RAQIV2CombinedUIQueryRequest,
): RAQIV2CombinedAPIQueryRequest => {
  const { timeSpec, ...snappedRequestBase } = request;
  return {
    ...snappedRequestBase,
    startTime: timeSpec.startTime,
    endTime: timeSpec.endTime,
  };
};

const makeQuery = async (
  clients: CombinedAPIClientWrapper,
  request: RAQIV2CombinedAPIQueryRequest,
): Promise<RAQIV2QueryResult> => {
  return clients.platformGatewayRAQIClient.query(request);
};

export const makeDimensionValuesQuery = async (
  clients: CombinedAPIClientWrapper,
  request: RAQIV2GetDimensionValuesRequest,
): Promise<RAQIV2DimensionValuesResult> => {
  return clients.platformGatewayRAQIClient.getDimensionValues(request);
};

export const fetchMetricMetadata = async (
  clients: CombinedAPIClientWrapper,
  request: RAQIV2GetMetricMetadataRequest,
): Promise<RAQIV2MetricMetadataResult | null> => {
  return catchRequestFail(
    clients.platformGatewayRAQIClient.getMetricMetadata(request),
    clients.onPartialFailure,
  );
};

const getRequestWithMetric = (
  { resource, ...snappedRequestBase }: RAQIV2CombinedUIQueryRequestWithoutMetric,
  metric: TRAQIV2APIMetric,
): RAQIV2CombinedUIQueryRequest => ({
  ...snappedRequestBase,
  resource,
  metric,
});

const fetchSeparateComparisonSeries = async (
  request: RAQIV2CombinedUIQueryRequest,
  clients: CombinedAPIClientWrapper,
  granularity: RAQIV2MetricGranularity,
  relativeOffset?: TComparisonOffset,
  customStartDate?: Date,
): Promise<RAQIV2QueryResultWithComparison> => {
  const { comparisonStartDate, comparisonEndDate } = getComparisonRange(
    request.timeSpec,
    granularity,
    relativeOffset,
    customStartDate,
  );
  const apiRequest = timeSpecToQueryTime(request);

  const comparisonRequest = {
    ...apiRequest,
    startTime: comparisonStartDate,
    endTime: comparisonEndDate,
  };

  const result = await Promise.all([
    makeQuery(clients, apiRequest),
    catchRequestFail(makeQuery(clients, comparisonRequest), clients.onPartialFailure),
  ]);
  return {
    result: result[0] ?? null,
    comparisonResult: result[1] ?? undefined,
  };
};

const fetchCombinedComparisonSeries = async (
  request: RAQIV2CombinedUIQueryRequest,
  clients: CombinedAPIClientWrapper,
  granularity: RAQIV2MetricGranularity,
  relativeOffset?: TComparisonOffset,
  customStartDate?: Date,
): Promise<RAQIV2QueryResultWithComparison> => {
  const { comparisonStartDate, comparisonEndDate } = getComparisonRange(
    request.timeSpec,
    granularity,
    relativeOffset,
    customStartDate,
  );

  const combinedRequest = {
    ...timeSpecToQueryTime(request),
    startTime: comparisonStartDate,
    endTime: request.timeSpec.endTime,
  };
  const combinedResult = await makeQuery(clients, combinedRequest);

  if (!combinedResult) {
    return {
      result: null,
    };
  }

  return {
    result: sliceRAQIV2QueryResultByTimeRange(
      combinedResult,
      request.timeSpec.startTime,
      request.timeSpec.endTime,
    ),
    comparisonResult: sliceRAQIV2QueryResultByTimeRange(
      combinedResult,
      comparisonStartDate,
      comparisonEndDate,
    ),
  };
};

const makeRequestByComparisonOption = async (
  request: RAQIV2CombinedUIQueryRequest,
  clients: CombinedAPIClientWrapper,
  comparison?: FetchComparisonOptions,
): Promise<RAQIV2QueryResultWithComparison> => {
  if (comparison === undefined) {
    return {
      result: (await makeQuery(clients, timeSpecToQueryTime(request))) ?? null,
    };
  }

  switch (comparison.mode) {
    case FetchComparisonSeriesMode.Separate:
      return fetchSeparateComparisonSeries(
        request,
        clients,
        comparison.granularity,
        comparison.relativeOffset,
        comparison.customStartDate,
      );
    case FetchComparisonSeriesMode.Combined:
      // None-granularity (cumulative) responses stamp a single aggregate point
      // that can land slightly outside the primary window. Combined mode slices
      // that window client-side and can drop the only point → 0 summaries.
      // Fall back to Separate so the primary query is returned unsliced.
      if (isCumulativeComparison(request.granularity, comparison)) {
        return fetchSeparateComparisonSeries(
          request,
          clients,
          comparison.granularity,
          comparison.relativeOffset,
          comparison.customStartDate,
        );
      }
      return fetchCombinedComparisonSeries(
        request,
        clients,
        comparison.granularity,
        comparison.relativeOffset,
        comparison.customStartDate,
      );
    default: {
      const exhaustiveCheck: never = comparison.mode;
      throw new Error(`Unhandled comparison fetch mode ${String(exhaustiveCheck)}`);
    }
  }
};

type TopNPseudoBreakdownDimensionInfo = {
  dimension: RAQIV2UIPseudoDimension;
  config: TUIPseudoDimensionTopNBreakdownConfig;
};
type MetricFanoutPseudoDimensionInfo = MetricFanoutDimensionInfo;
type MetricFanoutPseudoFilter = MetricFanoutPseudoDimensionInfo & {
  values: string[];
};

type VariantDisplayMap = Map<RAQIV2UIPseudoDimension, Map<string, string>>;

// Build the inbound `stableKey -> catalog display value` map by inverting the
// SAME `supportedDimensionValues` catalog used to construct the outbound
// request keys (`getStableVariantKey`). Deriving both directions from one
// source means a new catalog value (e.g. an added percentile) can never drift
// between the keys we send to ACE and the labels we render, and removes the
// separate hand-maintained key tables that previously had to be kept in sync.
const buildVariantDisplayMap = (
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[],
): VariantDisplayMap => {
  const displayMap: VariantDisplayMap = new Map();
  for (const { dimension, config } of metricFanoutPseudoBreakdown) {
    const keyToDisplay = displayMap.get(dimension) ?? new Map<string, string>();
    for (const value of config.supportedDimensionValues) {
      keyToDisplay.set(getStableVariantKey(dimension, value), value);
    }
    displayMap.set(dimension, keyToDisplay);
  }
  return displayMap;
};

// ACE tags each variant series with a stable `variantKey` and mirrors it into
// `value` (see ACE's `BuildVariantBreakdownValue`). We remap `value` to the
// catalog display value the rest of the FE/translation layer expects — keyed
// by the stable key via `variantDisplayMap` — and drop `variantKey` so
// normalized rows match the legacy fanout shape (`dimension` + `value` only).
// Unknown keys soft-fail: logged once per (dimension, key) and rendered as the
// raw key for debuggability rather than throwing.
const normalizeVariantBreakdownValues = (
  responses: RAQIV2QueryResponses,
  variantDisplayMap: VariantDisplayMap,
): RAQIV2QueryResponses => {
  const loggedUnknownKeys = new Set<string>();
  const normalizeResult = (
    result: RAQIV2QueryResult | null | undefined,
  ): RAQIV2QueryResult | null | undefined => {
    if (!result?.values) {
      return result;
    }
    return {
      ...result,
      values: result.values.map((metricValue) => ({
        ...metricValue,
        breakdownValue: metricValue.breakdownValue?.map((breakdownValue) => {
          const dimension = breakdownValue.dimension;
          const variantKey =
            'variantKey' in breakdownValue && typeof breakdownValue.variantKey === 'string'
              ? breakdownValue.variantKey
              : undefined;
          if (
            !variantKey ||
            dimension === undefined ||
            !isValidEnumValue(RAQIV2UIPseudoDimension, dimension)
          ) {
            return breakdownValue;
          }

          const displayValue = variantDisplayMap.get(dimension)?.get(variantKey);
          if (displayValue === undefined) {
            const dedupeKey = `${dimension}:${variantKey}`;
            if (!loggedUnknownKeys.has(dedupeKey)) {
              loggedUnknownKeys.add(dedupeKey);
              logAnalyticsError(
                `Unknown ACE metric variant key '${variantKey}' for dimension '${dimension}'`,
              );
            }
          }

          const normalizedBreakdownValue = {
            ...breakdownValue,
            value: displayValue ?? variantKey,
          };
          delete (normalizedBreakdownValue as { variantKey?: string }).variantKey;
          return normalizedBreakdownValue;
        }),
      })),
    };
  };

  const normalizedResponses: RAQIV2QueryResponses = {
    response: normalizeResult(responses.response) ?? null,
  };
  if (responses.comparisonResponse !== undefined) {
    normalizedResponses.comparisonResponse =
      normalizeResult(responses.comparisonResponse) ?? undefined;
  }
  if (responses.totalSeriesResponse !== undefined) {
    normalizedResponses.totalSeriesResponse =
      normalizeResult(responses.totalSeriesResponse) ?? undefined;
  }
  if (responses.totalSeriesComparisonResponse !== undefined) {
    normalizedResponses.totalSeriesComparisonResponse =
      normalizeResult(responses.totalSeriesComparisonResponse) ?? undefined;
  }
  return normalizedResponses;
};

const processBreakdownPseudoDimensions = (
  breakdown?: readonly TRAQIV2Dimension[],
): {
  apiBreakdown: RAQIV2Dimension[];
  topNPseudoBreakdown: TopNPseudoBreakdownDimensionInfo[];
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[];
} => {
  const apiBreakdown: RAQIV2Dimension[] = [];
  const topNPseudoBreakdown: TopNPseudoBreakdownDimensionInfo[] = [];
  const metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[] = [];
  breakdown?.forEach((dimension) => {
    if (isValidEnumValue(RAQIV2UIPseudoDimension, dimension)) {
      const { pseudoDimensionConfig: config } = RAQIV2DimensionDisplayConfig[dimension];
      const { type } = config;
      switch (type) {
        case RAQIV2UIPseudoDimensionType.MetricFanout:
          metricFanoutPseudoBreakdown.push({
            dimension,
            config,
          });
          break;
        case RAQIV2UIPseudoDimensionType.TopNBreakdown:
          topNPseudoBreakdown.push({
            dimension,
            config,
          });
          break;
        default: {
          const exhaustiveCheck: never = type;
          throw new Error(`Unhandled pseudo dimension type ${String(exhaustiveCheck)}`);
        }
      }
    }
    if (isValidEnumValue(RAQIV2Dimension, dimension)) {
      apiBreakdown.push(dimension);
    }
  });
  return { apiBreakdown, topNPseudoBreakdown, metricFanoutPseudoBreakdown };
};

// Narrows the whole filter, not just its dimension, so a copy carries the API
// filter's value and operation types rather than the UI filter union's.
const isAPIQueryFilter = (filter: RAQIV2QueryFilter): filter is RAQIV2APIQueryFilter =>
  isValidEnumValue(RAQIV2Dimension, filter.dimension);

const processFilterPseudoDimensions = (
  filters?: readonly RAQIV2QueryFilter[],
): {
  apiFilters: RAQIV2APIQueryFilter[];
  metricFanoutPseudoFilters: MetricFanoutPseudoFilter[];
} => {
  const apiFilters: RAQIV2APIQueryFilter[] = [];
  const metricFanoutPseudoFilters: MetricFanoutPseudoFilter[] = [];
  filters?.forEach((filter) => {
    const { dimension, values } = filter;
    if (isValidEnumValue(RAQIV2UIPseudoDimension, dimension)) {
      const { pseudoDimensionConfig: config } = RAQIV2DimensionDisplayConfig[dimension];
      const { type } = config;
      switch (type) {
        case RAQIV2UIPseudoDimensionType.MetricFanout:
          metricFanoutPseudoFilters.push({ dimension, config, values });
          break;
        case RAQIV2UIPseudoDimensionType.TopNBreakdown: {
          const apiDimension = config.filterAndBreakdownDimension;
          apiFilters.push({ dimension: apiDimension, values });
          break;
        }
        default: {
          const exhaustiveCheck: never = type;
          throw new Error(`Unhandled pseudo dimension type ${String(exhaustiveCheck)}`);
        }
      }
    }
    if (isAPIQueryFilter(filter)) {
      apiFilters.push({ ...filter });
    }
  });
  return {
    apiFilters,
    metricFanoutPseudoFilters,
  };
};

type ApiMetricWithBreakdown = {
  apiMetric: TRAQIV2APIMetric;
  fanoutBreakdownDimension?: RAQIV2UIPseudoDimension;
  fanoutBreakdownValue?: string;
};

type ApiMetrics = {
  apiMetrics: ApiMetricWithBreakdown[] | TRAQIV2APIMetric;
  metricForTotalSeries: TRAQIV2APIMetric;
  allAPIMetrics: TRAQIV2APIMetric[];
};

export const buildFanoutDimensionValues = (
  dimension: RAQIV2UIPseudoDimension,
  filterValue: string,
): TRAQIV2UIMetricFanoutDimensionValues => {
  return {
    percentile:
      dimension === RAQIV2UIPseudoDimension.PercentileType &&
      isValidEnumValue(RAQIV2PercentileType, filterValue)
        ? filterValue
        : null,
    aggregationType:
      dimension === RAQIV2UIPseudoDimension.AggregationType &&
      isValidEnumValue(RAQIV2AggregationType, filterValue)
        ? filterValue
        : null,
  };
};

/**
 * Given a ui metric, ui breakdowns and ui filters,
 * return the api metrics (along with the visual breakdown each represents, if there are multiple)
 * and pick the metric used for fetching total series
 */
const getApiMetrics = (
  givenMetric: TRAQIV2UIMetric,
  metricFanoutPseudoFilters: MetricFanoutPseudoFilter[],
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[],
): ApiMetrics => {
  if (isValidEnumValue(RAQIV2Metric, givenMetric)) {
    return {
      apiMetrics: givenMetric,
      metricForTotalSeries: givenMetric,
      allAPIMetrics: [givenMetric],
    };
  }

  // Group the metric fanout filters and breakdowns together by pseudo-dimension
  const metricFanoutDimensions: {
    dimension: RAQIV2UIPseudoDimension;
    config: TUIPseudoDimensionMetricFanoutConfig<string>;
    isBreakdown: boolean;
    filters: MetricFanoutPseudoFilter[];
  }[] = [];
  metricFanoutPseudoBreakdown.forEach(({ dimension, config }) => {
    metricFanoutDimensions.push({
      dimension,
      config,
      isBreakdown: true,
      filters: [],
    });
  });
  metricFanoutPseudoFilters.forEach((filter) => {
    // if we can find it in metricFanoutDimensions, add to its filters
    // otherwise create it with isBreakdown: false
    const prior = metricFanoutDimensions.find(({ dimension }) => dimension === filter.dimension);
    if (prior) {
      prior.filters.push(filter);
    } else {
      metricFanoutDimensions.push({
        dimension: filter.dimension,
        config: filter.config,
        isBreakdown: false,
        filters: [filter],
      });
    }
  });

  // if there are multiple fanout dimensions, we can't really handle that
  if (metricFanoutDimensions.length > 1) {
    const dimNames = metricFanoutDimensions.map(({ dimension }) => dimension).join(', ');
    throw new Error(`Cannot handle multiple fanout UIPseudoDimensions ${dimNames}`);
  }

  // If we don't have a percentile filter or dimension, we use the default API metric for that UI metric
  if (!metricFanoutDimensions.length) {
    const defaultForMetric = getAPIMetricFromUIMetric(givenMetric, {
      percentile: null,
      aggregationType: null,
    });
    return {
      apiMetrics: defaultForMetric,
      metricForTotalSeries: defaultForMetric,
      allAPIMetrics: [defaultForMetric],
    };
  }

  const fanoutDimension = metricFanoutDimensions[0];

  // if there is a filter, then we are just interpreting the givenMetric based on the filter
  // otherwise, if there is a breakdown, then we are fanning out, and will have multiple apiMetrics
  // NOTE(gperkins@ 20240422): Currently getAPIMetricFromUIMetric requires a percentile,
  //  so this code specifically handles the percentile fanout.
  const { config, isBreakdown, filters } = fanoutDimension;
  if (filters.length) {
    const filterValue = filters[0]?.values[0];
    if (!filterValue) {
      throw new Error('Could not find filter value for MetricFanout pseudo dimension');
    }
    const apiMetric = getAPIMetricFromUIMetric(
      givenMetric,
      buildFanoutDimensionValues(fanoutDimension.dimension, filterValue),
    );
    if (isBreakdown) {
      // if the breakdown is on percentile while there is a filter,
      //  we want that percentile to become the legend name of the series
      const allMetrics = new Set<TRAQIV2APIMetric>();
      allMetrics.add(apiMetric);
      return {
        apiMetrics: [
          {
            apiMetric,
            fanoutBreakdownDimension: fanoutDimension.dimension,
            fanoutBreakdownValue: filterValue,
          },
        ],
        metricForTotalSeries: apiMetric,
        allAPIMetrics: Array.from(allMetrics),
      };
    }
    return {
      apiMetrics: apiMetric,
      metricForTotalSeries: apiMetric,
      allAPIMetrics: [apiMetric],
    };
  }
  if (isBreakdown) {
    const allMetrics = new Set<TRAQIV2APIMetric>();
    const apiMetricsArray = config.supportedDimensionValues.map((dimensionValue) => ({
      apiMetric: getAPIMetricFromUIMetric(
        givenMetric,
        buildFanoutDimensionValues(fanoutDimension.dimension, dimensionValue),
      ),
      fanoutBreakdownDimension: fanoutDimension.dimension,
      fanoutBreakdownValue: dimensionValue,
    }));
    const metricForTotalSeries = getAPIMetricFromUIMetric(
      givenMetric,
      buildFanoutDimensionValues(fanoutDimension.dimension, config.totalSeries),
    );

    allMetrics.add(metricForTotalSeries);
    apiMetricsArray.forEach(({ apiMetric }) => {
      allMetrics.add(apiMetric);
    });

    return {
      apiMetrics: apiMetricsArray,
      metricForTotalSeries,
      allAPIMetrics: Array.from(allMetrics),
    };
  }
  throw new Error('Must have a breakdown or filter for each MetricFanout pseudo dimension');
};

/**
 * Given multiple responses and their breakdowns, combine them into one response
 * @param responses multiple responses from RAQI by fetching multiple related metrics
 * @param apiMetricsWithBreakdown
 * @returns combined response
 */
const combineResponesFromFanoutBreakdown = (
  responses: RAQIV2QueryResultWithComparison[],
  apiMetricsWithBreakdown: ApiMetricWithBreakdown[],
): RAQIV2QueryResultWithComparison => {
  return responses.reduce(
    (combinedResponse: RAQIV2QueryResultWithComparison, response, index) => {
      const { fanoutBreakdownDimension, fanoutBreakdownValue } = apiMetricsWithBreakdown[index];

      // Inject the fanout pseudo-dimension (e.g. PercentileType) alongside any
      // existing API breakdowns (e.g. SessionTimeBucket for duration charts).
      // Creates a new array to avoid aliased-reference mutation when
      // sliceRAQIV2QueryResultByTimeRange shares breakdownValue across result/comparisonResult.
      // Guard: fanout fields are optional on ApiMetricWithBreakdown because the total-series
      // entry (metricForTotalSeries) is built without them.
      let injectedResponse = response;
      if (fanoutBreakdownDimension && fanoutBreakdownValue) {
        const fanoutBreakdown = {
          dimension: fanoutBreakdownDimension,
          value: fanoutBreakdownValue,
        };
        const appendFanoutBreakdown = <T extends RAQIV2QueryResult | null | undefined>(
          result: T,
        ): T =>
          result?.values
            ? {
                ...result,
                values: result.values.map((v) => ({
                  ...v,
                  breakdownValue: [...(v.breakdownValue ?? []), fanoutBreakdown],
                })),
              }
            : result;
        injectedResponse = {
          ...response,
          result: appendFanoutBreakdown(response.result),
          comparisonResult: appendFanoutBreakdown(response.comparisonResult),
        };
      }

      return {
        result: {
          values: [
            ...(combinedResponse?.result?.values ?? []),
            ...(injectedResponse?.result?.values ?? []),
          ],
        },
        comparisonResult:
          combinedResponse.comparisonResult || injectedResponse.comparisonResult
            ? {
                values: [
                  ...(combinedResponse?.comparisonResult?.values ?? []),
                  ...(injectedResponse?.comparisonResult?.values ?? []),
                ],
              }
            : undefined,
      };
    },
    {
      result: null,
    },
  );
};

// DEPRECATED(DSA-6561): legacy FE TopN path; delete once ACE covers every
// `LegacyTopNOnlyFeatures` trigger in `makeTopNRankAceRequest`.
const combineResponseFromTopNBreakdown = (
  mainResponse: RAQIV2QueryResultWithComparison,
  otherResponse: RAQIV2QueryResultWithComparison,
): RAQIV2QueryResultWithComparison => {
  return {
    result: {
      values: [...(mainResponse?.result?.values ?? []), ...(otherResponse?.result?.values ?? [])],
    },
    comparisonResult:
      mainResponse.comparisonResult || otherResponse.comparisonResult
        ? {
            values: [
              ...(mainResponse?.comparisonResult?.values ?? []),
              ...(otherResponse?.comparisonResult?.values ?? []),
            ],
          }
        : undefined,
  };
};

export type MakeRAQIV2RequestOptions = {
  fetchTotalSeries?: boolean;
  fetchComparison?: FetchComparisonOptions;
  /**
   * Fetches the backend-computed period value for the unbroken-down total
   * series, including a filtered total on a breakdown chart.
   */
  fetchPeriodSummary?: boolean;
  /**
   * When true, comparison data may be fetched even if the request has breakdown dimensions.
   * Set by the chart when comparison data has a consumer on a breakdown chart:
   * the in-chart comparison overlay, a metric-driven quota line, or a summary
   * period-over-period chip (see `summaryRendersComparisonChip`). Without this,
   * `stripFetchComparisonForBreakdown` drops the comparison fetch for breakdown charts.
   */
  allowComparisonWithBreakdown?: boolean;
  fillMissingDatapoints?: boolean;
  /**
   * DSA-5784: when true (and the request qualifies), metric variant fanout is
   * delegated to ACE/AFC via a single DAG request instead of the legacy
   * client-side N-query fanout.
   */
  enableAceVariantFanout?: boolean;
};

/** Other complements exactly one selected value set per breakdown dimension. */
const MAX_OTHER_SERIES_SELECTION_FILTERS = 1;

export { determineLatestAvailableTime };

type FillComparisonSpec = {
  granularity: RAQIV2MetricGranularity;
  relativeOffset?: TComparisonOffset;
  customStartDate?: Date;
};

const resolveConfiguredMetricValueType = (metric: TRAQIV2APIMetric) =>
  getAnalyticsMetricDisplayConfig(getUIMetric(metric)).valueType;

const fillMissingDataPointsForResponse = (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  metricMetadata: RAQIV2MetricMetadataResult | null,
  mainResponse: RAQIV2QueryResultWithComparison,
  totalResponse: RAQIV2QueryResultWithComparison | undefined | null,
  fetchComparison: FillComparisonSpec | undefined,
  granularity: RAQIV2MetricGranularity,
  allAPIMetrics: TRAQIV2APIMetric[],
): RAQIV2QueryResponses =>
  fillMissingDataPointsForResponses({
    timeSpec: snappedRequestBase.timeSpec,
    metricMetadata,
    mainResponse,
    totalResponse,
    fetchComparison,
    granularity,
    metrics: allAPIMetrics,
    resolveValueType: resolveConfiguredMetricValueType,
    onMismatchError: logAnalyticsError,
  });

const fillMissingDataPointsForQueryResponses = (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  metricMetadata: RAQIV2MetricMetadataResult | null,
  responses: RAQIV2QueryResponses,
  fetchComparison: FillComparisonSpec | undefined,
  granularity: RAQIV2MetricGranularity,
  allAPIMetrics: TRAQIV2APIMetric[],
): RAQIV2QueryResponses =>
  fillMissingDataPointsForResponse(
    snappedRequestBase,
    metricMetadata,
    { result: responses.response, comparisonResult: responses.comparisonResponse },
    {
      result: responses.totalSeriesResponse ?? null,
      comparisonResult: responses.totalSeriesComparisonResponse,
    },
    fetchComparison,
    granularity,
    allAPIMetrics,
  );

const makeMainAndTotalRequestsForMetricFanout = async (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  apiMetrics: ApiMetricWithBreakdown[],
  clients: CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions,
  totalRequest: Promise<RAQIV2QueryResultWithComparison | null> | undefined,
): Promise<{
  mainResponse: RAQIV2QueryResultWithComparison;
  totalResponse: RAQIV2QueryResultWithComparison | undefined | null;
}> => {
  // snappedRequestBase.breakdown carries any real API breakdowns (e.g. duration
  // bucket dimensions) so they are included in each per-fanout-value request.
  const [totalResponse, ...mainResponses] = await Promise.all([
    totalRequest,
    ...apiMetrics.map(({ apiMetric }) =>
      makeRequestByComparisonOption(
        getRequestWithMetric(snappedRequestBase, apiMetric),
        clients,
        options.fetchComparison,
      ),
    ),
  ]);
  const mainResponse = combineResponesFromFanoutBreakdown(mainResponses, apiMetrics);
  return { mainResponse, totalResponse };
};

// DEPRECATED(DSA-6561): legacy FE TopN path; delete once ACE covers every
// `LegacyTopNOnlyFeatures` trigger in `makeTopNRankAceRequest`.
const processUngroupedOtherResultWithComparison = (
  otherResponse: RAQIV2QueryResultWithComparison | null,
  otherTopNApiFilters: RAQIV2APIQueryFilter[],
): RAQIV2QueryResultWithComparison => {
  if (!otherResponse) {
    return { result: null };
  }
  const otherDimensions = otherTopNApiFilters.map(({ dimension }) => dimension);
  const otherResult = processUngroupedOtherResponse(otherResponse.result, otherDimensions);
  const otherComparisonResult = processUngroupedOtherResponse(
    otherResponse.comparisonResult,
    otherDimensions,
  );
  return {
    result: otherResult,
    comparisonResult: otherComparisonResult ?? undefined,
  };
};

// DEPRECATED(DSA-6561): legacy FE TopN path; delete once ACE covers every
// `LegacyTopNOnlyFeatures` trigger in `makeTopNRankAceRequest`.
const makeMainRequestAndOtherRequest = async (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  apiMetric: TRAQIV2APIMetric,
  clients: CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions,
  totalRequest: Promise<RAQIV2QueryResultWithComparison | null> | undefined,
  topNApiFilters: RAQIV2APIQueryFilter[],
  otherTopNApiFilters: RAQIV2APIQueryFilter[],
  apiBreakdown: RAQIV2Dimension[],
): Promise<{
  mainResponse: RAQIV2QueryResultWithComparison;
  totalResponse: RAQIV2QueryResultWithComparison | undefined | null;
}> => {
  const mainFilters = [...(snappedRequestBase?.filter ?? []), ...topNApiFilters];
  const otherFilters = [...(snappedRequestBase?.filter ?? []), ...otherTopNApiFilters];

  // Only fetch "other" if there are any dimensions that want it (showOther === true)
  const shouldFetchOther = otherTopNApiFilters.length > 0;

  // The "other" request must drop the dimensions being filtered with
  // NotContains from the breakdown (otherwise there would be nothing left to
  // call "Other"), but it MUST keep any other breakdown dimensions so that
  // the resulting "Other" rows are produced per-(remaining-breakdown) rather
  // than collapsed into a single grand-total row.
  const otherFilteredDimensions = new Set(otherTopNApiFilters.map(({ dimension }) => dimension));
  const otherRequestBreakdown = apiBreakdown.filter((d) => !otherFilteredDimensions.has(d));

  const [totalResponse, mainResponsePrimary, otherResponseUngrouped] = await Promise.all([
    totalRequest,
    makeRequestByComparisonOption(
      getRequestWithMetric({ ...snappedRequestBase, filter: mainFilters }, apiMetric),
      clients,
      options.fetchComparison,
    ),
    shouldFetchOther
      ? makeRequestByComparisonOption(
          getRequestWithMetric(
            {
              ...snappedRequestBase,
              breakdown: otherRequestBreakdown.length ? otherRequestBreakdown : undefined,
              filter: otherFilters,
            },
            apiMetric,
          ),
          clients,
          options.fetchComparison,
        )
      : Promise.resolve({ result: null }),
  ]);

  const otherResponse = shouldFetchOther
    ? processUngroupedOtherResultWithComparison(otherResponseUngrouped, otherTopNApiFilters)
    : { result: null };

  const mainResponse = combineResponseFromTopNBreakdown(mainResponsePrimary, otherResponse);
  return { mainResponse, totalResponse };
};

const maybeRemoveBreakdownValueForTotalSeries = (result: RAQIV2QueryResult) =>
  normalizeTotalSeries(
    result,
    (dimension) =>
      isValidEnumValue(RAQIV2Dimension, dimension) && isDurationBucketDimension(dimension),
  );

const buildTotalRequestIfNecessary = (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  metricForTotalSeries: TRAQIV2APIMetric,
  clients: CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions,
  apiBreakdown: RAQIV2Dimension[],
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[],
): Promise<RAQIV2QueryResultWithComparison | null> | undefined => {
  // A request for metric used in duration chart requires one of its breakdowns to be a duration bucket dimension.
  // That duration bucket dimension values are used as intervals on the chart's x-axis as opposed to timestamp in a time series chart.
  // If the request is for metric with a duration context, i.e. contains a duration bucket dimension in its breakdown, we should filter them out
  // when checking if we should fetch total series.
  const durationBreakdowns: TDurationBucketDimension[] = [];
  const nonDurationBreakdowns: RAQIV2Dimension[] = [];
  apiBreakdown.forEach((dimension) => {
    if (isDurationBucketDimension(dimension)) {
      durationBreakdowns.push(dimension);
    } else {
      nonDurationBreakdowns.push(dimension);
    }
  });

  const shouldFetchTotal =
    options.fetchTotalSeries &&
    (nonDurationBreakdowns.length || metricFanoutPseudoBreakdown.length);

  return shouldFetchTotal
    ? catchRequestFail(
        makeRequestByComparisonOption(
          getRequestWithMetric(
            {
              ...snappedRequestBase,
              breakdown: durationBreakdowns.length ? durationBreakdowns : undefined,
            },
            metricForTotalSeries,
          ),
          clients,
          options.fetchComparison,
        ),
        clients.onPartialFailure,
      )
    : undefined;
};

const makeMainAndTotalAndOtherRequests = async (
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric,
  { apiMetrics, metricForTotalSeries }: ApiMetrics,
  apiBreakdown: RAQIV2Dimension[],
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[],
  clients: CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions,
  topNApiFilters: RAQIV2APIQueryFilter[],
  otherTopNApiFilters: RAQIV2APIQueryFilter[],
): Promise<{
  mainResponse: RAQIV2QueryResultWithComparison;
  totalResponse: RAQIV2QueryResultWithComparison | undefined | null;
}> => {
  const totalRequest = buildTotalRequestIfNecessary(
    snappedRequestBase,
    metricForTotalSeries,
    clients,
    options,
    apiBreakdown,
    metricFanoutPseudoBreakdown,
  );

  if (Array.isArray(apiMetrics)) {
    return makeMainAndTotalRequestsForMetricFanout(
      snappedRequestBase,
      apiMetrics,
      clients,
      options,
      totalRequest,
    );
  }
  if (topNApiFilters.length || otherTopNApiFilters.length) {
    return makeMainRequestAndOtherRequest(
      snappedRequestBase,
      apiMetrics,
      clients,
      options,
      totalRequest,
      topNApiFilters,
      otherTopNApiFilters,
      apiBreakdown,
    );
  }

  // Standard flow -- use the apiBreakdown from the given request
  const [mainResponse, totalResponse] = await Promise.all([
    makeRequestByComparisonOption(
      getRequestWithMetric(
        {
          ...snappedRequestBase,
          breakdown: apiBreakdown,
        },
        apiMetrics,
      ),
      clients,
      options.fetchComparison,
    ),
    totalRequest,
  ]);

  // Note: when breakdown by FanoutMetric is first selected, breakdownValue is cached in the response.
  // need to clear the breakdownValue when the same request is sent as a total series request.
  if (totalResponse) {
    const { comparisonResult, result } = totalResponse;
    return {
      mainResponse,
      totalResponse: {
        comparisonResult: comparisonResult
          ? maybeRemoveBreakdownValueForTotalSeries(comparisonResult)
          : comparisonResult,
        result: result ? maybeRemoveBreakdownValueForTotalSeries(result) : result,
      },
    };
  }

  return { mainResponse, totalResponse };
};

const getTopNRequestTimeRange = (
  limitTimeRange: TUIPseudoDimensionTopNBreakdownConfig['limitTimeRange'],
  {
    timeSpec: { startTime: givenStartTime, endTime: givenEndTime },
  }: Pick<RAQIV2CombinedUIQueryRequestWithoutMetric, 'timeSpec'>,
): { startTime: Date; endTime: Date } => {
  if (limitTimeRange === 'query') {
    return {
      startTime: new Date(givenStartTime),
      endTime: new Date(givenEndTime),
    };
  }
  const startTime = new Date(givenStartTime);
  startTime.setDate(startTime.getDate() - limitTimeRange.previousDays);
  return { startTime, endTime: new Date(givenEndTime) };
};

const sortAsNum = (a: string, b: string) => {
  const numA = Number(a);
  const numB = Number(b);
  const isNumA = !Number.isNaN(numA) && Number.isFinite(numA) && a.trim() !== '';
  const isNumB = !Number.isNaN(numB) && Number.isFinite(numB) && b.trim() !== '';
  if (isNumA && isNumB) {
    return numB - numA;
  }
  return a.localeCompare(b);
};

const getBreakdownValueFilterForDimension = (
  result: RAQIV2QueryResult,
  dimension: RAQIV2Dimension,
): RAQIV2APIQueryFilter => {
  const filter: RAQIV2QueryFilter = { dimension, values: [] };
  result.values?.forEach(({ breakdownValue }) => {
    const value = breakdownValue?.find(({ dimension: d }) => d === dimension)?.value;
    if (value) {
      filter.values.push(value);
    }
  });
  return filter;
};

// DEPRECATED(DSA-6561): legacy FE TopN path; delete once ACE covers every
// `LegacyTopNOnlyFeatures` trigger in `makeTopNRankAceRequest`.
const processTopNBreakdowns = async (
  topNPseudoBreakdown: TopNPseudoBreakdownDimensionInfo[],
  clients: CombinedAPIClientWrapper,
  baseRequest: RAQIV2CombinedUIQueryRequest,
): Promise<{
  breakdown: RAQIV2Dimension[];
  mainFilters: RAQIV2APIQueryFilter[];
  otherFilters: RAQIV2APIQueryFilter[];
}> => {
  const requests = topNPseudoBreakdown.map(
    async ({ config: { filterAndBreakdownDimension, orderConfig, limitTimeRange, n } }) => {
      const { startTime, endTime } = getTopNRequestTimeRange(limitTimeRange, baseRequest);

      // Use orderConfig if available, otherwise fall back to label-based ordering
      if (!orderConfig?.metric) {
        // No order metric specified - use label-based ordering (alphabetical)
        const res = await makeQuery(
          clients,
          timeSpecToQueryTime({
            ...baseRequest,
            breakdown: [filterAndBreakdownDimension],
          }),
        );
        const resultFilters = getBreakdownValueFilterForDimension(res, filterAndBreakdownDimension);
        return {
          ...resultFilters,
          values: resultFilters.values.sort(sortAsNum).slice(0, n),
        };
      }

      // Build filters: combine base filters with optional filters from orderConfig
      const orderFilters: RAQIV2APIQueryFilter[] = [...(baseRequest.filter ?? [])];
      orderConfig.filters?.forEach(({ dimension, values, operation }) => {
        if (isValidEnumValue(RAQIV2Dimension, dimension)) {
          orderFilters.push({ dimension, values, operation });
        }
      });

      // Query the API to get top N values based on the ordering metric
      const orderRequest = {
        ...baseRequest,
        breakdown: [filterAndBreakdownDimension],
        metric: orderConfig.metric,
        granularity: RAQIV2MetricGranularity.None,
        limit: n,
        filter: orderFilters.length > 0 ? orderFilters : undefined,
        startTime,
        endTime,
      };

      const orderResult = await makeQuery(
        clients,
        timeSpecToQueryTime(getRequestWithMetric(orderRequest, orderConfig.metric)),
      );

      // Extract top N dimension values from the result, preserving ranking order
      return getBreakdownValueFilterForDimension(orderResult, filterAndBreakdownDimension);
    },
  );
  const mainFilters = await Promise.all(requests);

  // Only create "other" filters for dimensions that have showOther === true
  const otherFilters: RAQIV2APIQueryFilter[] = [];
  mainFilters.forEach((filter, index) => {
    const shouldShowOther = topNPseudoBreakdown[index].config.showOther;
    if (shouldShowOther && filter.values.length > 0) {
      otherFilters.push({
        ...filter,
        operation: RAQIV2FilterOperation.NotContains,
      });
    }
  });

  const breakdown = topNPseudoBreakdown.map(
    ({ config: { filterAndBreakdownDimension } }) => filterAndBreakdownDimension,
  );
  return { breakdown, mainFilters, otherFilters };
};

// Shared comparison orchestration for ACE DAG requests. Both computed-metric
// and metric-variant fanout paths execute a `(timeSpec) => RAQIV2QueryResponses`
// over the primary window and, when a comparison is requested, either fetch a
// separate comparison window or slice a single combined window. Total-series
// fields are sliced/forwarded too; they are simply absent (undefined) for the
// variant fanout path, which has no Total branch.
const executeAceDagComparison = async (
  executeForTimeSpec: (
    timeSpec: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest>['timeSpec'],
  ) => Promise<RAQIV2QueryResponses>,
  baseTimeSpec: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest>['timeSpec'],
  granularity: RAQIV2MetricGranularity,
  comparison: FetchComparisonOptions | undefined,
  onPartialFailure?: () => void,
): Promise<RAQIV2QueryResponses> => {
  if (comparison === undefined) {
    return executeForTimeSpec(baseTimeSpec);
  }

  const { comparisonStartDate, comparisonEndDate } = getComparisonRange(
    baseTimeSpec,
    comparison.granularity,
    comparison.relativeOffset,
    comparison.customStartDate,
  );

  switch (comparison.mode) {
    case FetchComparisonSeriesMode.Separate: {
      const comparisonTimeSpec = {
        ...baseTimeSpec,
        startTime: comparisonStartDate,
        endTime: comparisonEndDate,
      };
      const [primary, comparisonResult] = await Promise.all([
        executeForTimeSpec(baseTimeSpec),
        catchRequestFail(executeForTimeSpec(comparisonTimeSpec), onPartialFailure),
      ]);
      return {
        ...primary,
        comparisonResponse: comparisonResult?.response ?? undefined,
        totalSeriesComparisonResponse: comparisonResult?.totalSeriesResponse,
      };
    }
    case FetchComparisonSeriesMode.Combined: {
      // Mirror makeRequestByComparisonOption: Combined + None can drop the only
      // cumulative aggregate point during primary-window slicing.
      if (isCumulativeComparison(granularity, comparison)) {
        const comparisonTimeSpec = {
          ...baseTimeSpec,
          startTime: comparisonStartDate,
          endTime: comparisonEndDate,
        };
        const [primary, comparisonResult] = await Promise.all([
          executeForTimeSpec(baseTimeSpec),
          catchRequestFail(executeForTimeSpec(comparisonTimeSpec), onPartialFailure),
        ]);
        return {
          ...primary,
          comparisonResponse: comparisonResult?.response ?? undefined,
          totalSeriesComparisonResponse: comparisonResult?.totalSeriesResponse,
        };
      }
      const combined = await executeForTimeSpec({
        ...baseTimeSpec,
        startTime: comparisonStartDate,
        endTime: baseTimeSpec.endTime,
      });
      return {
        response: combined.response
          ? sliceRAQIV2QueryResultByTimeRange(
              combined.response,
              baseTimeSpec.startTime,
              baseTimeSpec.endTime,
            )
          : null,
        comparisonResponse: combined.response
          ? sliceRAQIV2QueryResultByTimeRange(
              combined.response,
              comparisonStartDate,
              comparisonEndDate,
            )
          : undefined,
        totalSeriesResponse: combined.totalSeriesResponse
          ? sliceRAQIV2QueryResultByTimeRange(
              combined.totalSeriesResponse,
              baseTimeSpec.startTime,
              baseTimeSpec.endTime,
            )
          : undefined,
        totalSeriesComparisonResponse: combined.totalSeriesResponse
          ? sliceRAQIV2QueryResultByTimeRange(
              combined.totalSeriesResponse,
              comparisonStartDate,
              comparisonEndDate,
            )
          : undefined,
      };
    }
    default: {
      const exhaustiveCheck: never = comparison.mode;
      throw new Error(`Unhandled comparison fetch mode ${String(exhaustiveCheck)}`);
    }
  }
};

const makeComputedMetricRequest = async ({
  queryRequest,
  snappedTimeSpec,
  metric,
  clients,
  fetchTotalSeries,
  fetchPeriodSummary,
  comparison,
}: {
  queryRequest: RAQIV2UIQueryRequest;
  snappedTimeSpec: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest>['timeSpec'];
  metric: ComputedMetric;
  clients: CombinedAPIClientWrapper;
  fetchTotalSeries: boolean | undefined;
  fetchPeriodSummary: boolean | undefined;
  comparison?: FetchComparisonOptions;
}): Promise<RAQIV2QueryResponses> => {
  const { metricVariant, breakdown } = splitMetricVariantFromBreakdown(
    queryRequest.metricVariant,
    queryRequest.breakdown,
  );
  const executeForTimeSpec = async (
    timeSpec: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest>['timeSpec'],
  ) => {
    let dagRequest: ReturnType<typeof buildComputedMetricDag>;
    try {
      const computedQueryRequest: RAQIV2UIQueryRequest = {
        ...queryRequest,
        breakdown,
        metricVariant,
        timeSpec,
        metric,
      };
      dagRequest = buildComputedMetricDag(
        computedQueryRequest,
        // Mirror the standard RAQI flow's `buildTotalRequestIfNecessary` opt-in:
        // only emit the parallel no-breakdown "Total" branch when the caller
        // has explicitly asked for a total series. Surfaces that opt out
        // (Explore Mode table, item summary cards, player-feedback chart, …)
        // would otherwise get an unwanted Total row/series via
        // `RAQIV2QueryResponses.totalSeriesResponse`.
        {
          includeTotalBranch: Boolean(fetchTotalSeries),
        },
      );
    } catch (error) {
      logAnalyticsError(
        `Failed to build computed metric DAG: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
    return makeACERequest(clients, dagRequest, {
      // Real user-authored formulas opt in to the computed-metric error so
      // the chart abnormal-state mapper renders the formula-specific copy.
      // Identity formulas (single-source `formula: 'A'`) — whether
      // L7-smoothed or the plain toggle-ON seed — inherit the generic
      // default because the formula is a passthrough with no user-authored
      // expression that could fail; execution failures are
      // upstream-query-only and render the recoverable "request failed"
      // copy instead of the misleading "Unable to compute this formula …"
      // message. A user-authored formula WITH L7 smoothing enabled (e.g.
      // `formula: 'A / B', l7Smoothing: true`) still gets the
      // computed-metric error because the DAG builder evaluates the formula
      // before the rolling window — formula failures (division by zero,
      // complexity exceeded) can still occur on those.
      executionErrorSource: isIdentityFormulaComputedMetric(metric) ? undefined : 'computed-metric',
    });
  };

  const fanoutInfo = isMetricVariantFanout(metricVariant)
    ? getMetricFanoutDimensionInfo(
        metricVariant,
        metric.sources.map((source) => getUIMetricFromAtomicMetricLike(source.metric)),
      )
    : undefined;
  const periodSummaryMetric =
    fetchPeriodSummary && !fanoutInfo ? getPeriodSummaryBaseMetricForL7(metric) : undefined;
  const periodSummaryFilters = periodSummaryMetric
    ? processFilterPseudoDimensions(queryRequest.filter).apiFilters.filter(
        ({ dimension }) =>
          dimension !== RAQIV2Dimension.CustomEventName &&
          RAQIV2MetricToSupportedDimensions[periodSummaryMetric]?.includes(dimension),
      )
    : [];
  return executeWithPeriodSummaries({
    client: clients.platformGatewayRAQIClient,
    onPartialFailure: clients.onPartialFailure,
    plan: periodSummaryMetric
      ? {
          request: {
            resource: queryRequest.resource,
            granularity: queryRequest.granularity,
            filter: periodSummaryFilters.length ? periodSummaryFilters : undefined,
            timeSpec: snappedTimeSpec,
          },
          metric: periodSummaryMetric,
          comparison,
        }
      : undefined,
    execute: async () => {
      const responses = await executeAceDagComparison(
        executeForTimeSpec,
        snappedTimeSpec,
        queryRequest.granularity,
        comparison,
        clients.onPartialFailure,
      );
      return fanoutInfo
        ? normalizeVariantBreakdownValues(responses, buildVariantDisplayMap([fanoutInfo]))
        : responses;
    },
  });
};

const buildStandardMetricVariantFanoutDag = (
  request: RAQIV2CombinedUIQueryRequestWithoutMetric,
  metric: TRAQIV2UIMetric,
  apiBreakdown: RAQIV2Dimension[],
  apiFilters: RAQIV2APIQueryFilter[],
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[],
): AnalyticsQueryGatewayExecuteDagRequest => {
  const variantBreakdown = metricFanoutPseudoBreakdown[0];
  if (!variantBreakdown || getVariantKind(variantBreakdown.dimension) == null) {
    throw new Error('Expected a supported metric fanout pseudo-dimension for ACE variant fanout');
  }

  const breakdownSpecs = [
    ...apiBreakdown.map((dimension) => ({
      dimensionBreakdown: {
        dimension,
      },
    })),
    buildVariantBreakdownSpec(variantBreakdown),
  ];

  const dagRequest = {
    graph: {
      id: `variant_fanout_${metric}`,
      name: 'Metric Variant Fanout DAG',
      nodes: [
        {
          id: 'query_main',
          type: AceNodeType.Query,
          queryConfig: {
            metric,
            filters: apiFilters.length ? apiFilters : undefined,
            breakdownSpecs,
          },
        },
        {
          id: MAIN_OUTPUT_NODE_ID,
          type: AceNodeType.Output,
          outputConfig: {
            input: 'query_main',
            alias: 'main',
          },
        },
      ],
    },
    context: {
      resourceType: mapChartResourceTypeToTargetResourceType(
        request.resource.type,
        AceResourceType,
      ),
      resourceId: request.resource.id.toString(),
      granularity: request.granularity,
      startTime: request.timeSpec.startTime.toISOString(),
      endTime: request.timeSpec.endTime.toISOString(),
    },
  };
  return dagRequest;
};

const makeStandardMetricVariantFanoutRequest = async ({
  snappedRequestBase,
  metric,
  apiBreakdown,
  apiFilters,
  metricFanoutPseudoBreakdown,
  clients,
  comparison,
}: {
  snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric;
  metric: TRAQIV2UIMetric;
  apiBreakdown: RAQIV2Dimension[];
  apiFilters: RAQIV2APIQueryFilter[];
  metricFanoutPseudoBreakdown: MetricFanoutPseudoDimensionInfo[];
  clients: CombinedAPIClientWrapper;
  comparison?: FetchComparisonOptions;
}): Promise<RAQIV2QueryResponses> => {
  const executeForTimeSpec = (
    timeSpec: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest>['timeSpec'],
  ) =>
    makeACERequest(
      clients,
      buildStandardMetricVariantFanoutDag(
        { ...snappedRequestBase, timeSpec },
        metric,
        apiBreakdown,
        apiFilters,
        metricFanoutPseudoBreakdown,
      ),
      {
        // Tag failures as variant fanout (not computed metric) for accurate
        // operator/Sentry routing; still handled gracefully via the shared
        // `isAceDagExecutionError` path.
        executionErrorSource: 'variant-fanout',
      },
    );

  const variantDisplayMap = buildVariantDisplayMap(metricFanoutPseudoBreakdown);
  const responses = await executeAceDagComparison(
    executeForTimeSpec,
    snappedRequestBase.timeSpec,
    snappedRequestBase.granularity,
    comparison,
    clients.onPartialFailure,
  );
  return normalizeVariantBreakdownValues(responses, variantDisplayMap);
};

type RequestMetricSelection =
  | {
      kind: 'standard';
      metric: AtomicMetricLike<TRAQIV2UIMetric>;
    }
  | {
      kind: 'computed';
      metric: ComputedMetric;
    };

const resolveRequestMetricSelection = (
  metric: MetricLike<TRAQIV2UIMetric>,
): RequestMetricSelection => {
  if (isComputedMetric(metric)) {
    return {
      kind: 'computed',
      metric,
    };
  }
  return {
    kind: 'standard',
    metric,
  };
};

const resolveAtomicMetricFilters = (
  metric: AtomicMetricLike<TRAQIV2UIMetric>,
  filters: readonly RAQIV2QueryFilter[] | undefined,
): readonly RAQIV2QueryFilter[] | undefined => {
  if (!isCustomEventsAtomicMetricLike(metric)) {
    return filters;
  }
  const withoutAtomicOwnedFilters = filters?.filter(
    (filter) =>
      filter.dimension !== RAQIV2Dimension.CustomEventName &&
      filter.dimension !== RAQIV2UIPseudoDimension.AggregationType,
  );
  return [
    {
      dimension: RAQIV2Dimension.CustomEventName,
      values: [metric.customEventName],
    },
    {
      dimension: RAQIV2UIPseudoDimension.AggregationType,
      values: [metric.aggregationType ?? RAQIV2AggregationType.Sum],
    },
    ...(withoutAtomicOwnedFilters ?? []),
  ];
};

function resolveAtomicRequestDimensions({
  metric,
  breakdown,
  metricVariant,
  filter,
}: {
  metric: AtomicMetricLike<TRAQIV2UIMetric>;
  breakdown?: readonly TRAQIV2Dimension[];
  metricVariant?: MetricVariant;
  filter?: readonly RAQIV2QueryFilter[];
}) {
  const uiMetric = getUIMetricFromAtomicMetricLike(metric);
  const { metricVariant: variant, breakdown: resolvedBreakdown } = splitMetricVariantFromBreakdown(
    metricVariant,
    breakdown,
  );
  const fanout = isMetricVariantFanout(variant)
    ? getMetricFanoutDimensionInfo(variant, [uiMetric])
    : undefined;
  return {
    uiMetric,
    resolvedBreakdown,
    metricFanoutPseudoBreakdown: fanout ? [fanout] : [],
    ...processFilterPseudoDimensions(resolveAtomicMetricFilters(metric, filter)),
  };
}

/** The single API metric and first normalized filter of a standard chart query. */
export function getSingleAtomicRequestAttribution(
  input: Parameters<typeof resolveAtomicRequestDimensions>[0],
): { apiMetric: TRAQIV2APIMetric; filterDimension: RAQIV2Dimension | null } | undefined {
  const { uiMetric, apiFilters, metricFanoutPseudoFilters, metricFanoutPseudoBreakdown } =
    resolveAtomicRequestDimensions(input);
  const dimensions = new Set([
    ...metricFanoutPseudoFilters.map(({ dimension }) => dimension),
    ...metricFanoutPseudoBreakdown.map(({ dimension }) => dimension),
  ]);
  if (dimensions.size > 1 || metricFanoutPseudoFilters.some(({ values }) => !values[0])) {
    return undefined;
  }
  const { allAPIMetrics } = getApiMetrics(
    uiMetric,
    metricFanoutPseudoFilters,
    metricFanoutPseudoBreakdown,
  );
  const firstUserFilter = isCustomEventsAtomicMetricLike(input.metric)
    ? apiFilters.find(({ dimension }) => dimension !== RAQIV2Dimension.CustomEventName)
    : apiFilters[0];
  return allAPIMetrics.length === 1
    ? { apiMetric: allAPIMetrics[0], filterDimension: firstUserFilter?.dimension ?? null }
    : undefined;
}

const makeRAQIV2Request = async (
  queryRequest: RAQIV2UIQueryRequest,
  requestClients: RAQIV2CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions = {},
  executionOptions: RAQIV2RequestExecutionOptions = {},
): Promise<RAQIV2QueryResponses> => {
  // Per-execution notifications stay out of resolved options and semantic cache keys.
  const clients: CombinedAPIClientWrapper = { ...requestClients, ...executionOptions };
  const {
    metric: givenMetric,
    breakdown: givenBreakdown,
    metricVariant: givenMetricVariant,
    filter: givenFilters,
    timeSpec: givenTimeSpec,
    resource,
    granularity,
    limit,
  }: ExactRAQIV2UIQueryRequest<RAQIV2UIQueryRequest> = queryRequest;
  const requestedFetchComparison = options.fetchComparison;
  const comparisonRangePolicy =
    requestedFetchComparison?.rangePolicy ?? DEFAULT_COMPARISON_CONFIG.rangePolicy;
  const fetchComparison =
    requestedFetchComparison && isComparisonRangeAllowed(givenTimeSpec, comparisonRangePolicy)
      ? requestedFetchComparison
      : undefined;
  const resolvedOptions =
    fetchComparison === requestedFetchComparison
      ? options
      : {
          ...options,
          fetchComparison,
        };
  const { fillMissingDatapoints: fillMissingDatapointsForMetric } = resolvedOptions;
  const defaultSnapGranularity = givenTimeSpec.snapGranularity ?? granularity;
  let snappedTimeSpec = buildSnappedTimeSpec(givenTimeSpec, defaultSnapGranularity);
  const metricSelection = resolveRequestMetricSelection(givenMetric);

  if (metricSelection.kind === 'computed') {
    return makeComputedMetricRequest({
      queryRequest,
      snappedTimeSpec,
      metric: metricSelection.metric,
      clients,
      fetchTotalSeries: resolvedOptions.fetchTotalSeries,
      fetchPeriodSummary: resolvedOptions.fetchPeriodSummary,
      comparison: fetchComparison,
    });
  }
  const { metric } = metricSelection;
  const {
    uiMetric,
    resolvedBreakdown,
    metricFanoutPseudoBreakdown,
    apiFilters,
    metricFanoutPseudoFilters,
  } = resolveAtomicRequestDimensions({
    metric,
    metricVariant: givenMetricVariant,
    breakdown: givenBreakdown,
    filter: givenFilters,
  });
  const [metricFanoutFromVariant] = metricFanoutPseudoBreakdown;
  const metricDimensions = RAQIV2MetricToSupportedDimensions[uiMetric];
  if (
    metricFanoutFromVariant &&
    metricDimensions &&
    !metricDimensions.includes(metricFanoutFromVariant.dimension)
  ) {
    throw new RAQIV2ValidationError(
      RAQIV2ValidationErrorType.UnsupportedBreakdown,
      `Metric ${uiMetric} does not support breakdown dimension ${metricFanoutFromVariant.dimension}. Supported dimensions: ${metricDimensions.join(
        ', ',
      )}`,
      uiMetric,
      metricFanoutFromVariant.dimension,
    );
  }

  // Handle pseudo-metrics and pseudo-dimensions. Fanout axes are resolved from
  // `metricVariant` (including leftover breakdown entries lifted by
  // `splitMetricVariantFromBreakdown`), so `resolvedBreakdown` has none left.
  const { apiBreakdown: apiBreakdownBase, topNPseudoBreakdown } =
    processBreakdownPseudoDimensions(resolvedBreakdown);
  // Read selections from the resolved filters, so a TopN filter alias such as
  // TopCountries counts as a selection on its API dimension. The legacy
  // metric-fanout path builds no Other query, so fanout breakdowns keep an
  // ordinary filtered breakdown until per-variant Other exists.
  const otherSeriesSelection =
    metricFanoutPseudoBreakdown.length > 0
      ? withoutOtherSeriesSelection(apiFilters)
      : resolveOtherSeriesSelection(apiBreakdownBase, apiFilters);
  const {
    dimensions: otherSeriesDimensions,
    selectionFilters: otherSeriesSelectionFilters,
    scopeFilters: otherSeriesScopeFilters,
  } = otherSeriesSelection;
  // Other is the complement of one selected value set. ACE builds it by dropping
  // every CONTAINS filter on the dimension, so a second CONTAINS (for example a
  // scope plus a narrower selection) would put values outside the scope into
  // Other. ACE rejects that shape; reject it here before any query runs.
  const dimensionWithMultipleSelections = otherSeriesDimensions.find(
    (dimension) =>
      otherSeriesSelectionFilters.filter((filter) => filter.dimension === dimension).length >
      MAX_OTHER_SERIES_SELECTION_FILTERS,
  );
  if (dimensionWithMultipleSelections !== undefined) {
    throw new RAQIV2ValidationError(
      RAQIV2ValidationErrorType.InvalidOtherSeriesSelection,
      `Other series for dimension ${dimensionWithMultipleSelections} requires exactly one CONTAINS filter.`,
      uiMetric,
      dimensionWithMultipleSelections,
    );
  }
  const { apiMetrics, metricForTotalSeries, allAPIMetrics } = getApiMetrics(
    uiMetric,
    metricFanoutPseudoFilters,
    metricFanoutPseudoBreakdown,
  );
  const isDurationBucketCumulativeRequest =
    granularity === RAQIV2MetricGranularity.None &&
    apiBreakdownBase.some(isDurationBucketDimension);

  // Handle metadata call in parallel if data filling is enabled
  const shouldFillMissingDatapoints =
    fillMissingDatapointsForMetric && isSupportedGranularityForFillMissingDatapoints(granularity);
  const shouldFetchMetricMetadata = shouldFillMissingDatapoints
    ? true
    : isDurationBucketCumulativeRequest;
  const metricMetadataPromise = shouldFetchMetricMetadata
    ? fetchMetricMetadata(clients, { metrics: allAPIMetrics })
    : Promise.resolve(null);
  if (isDurationBucketCumulativeRequest) {
    const metricMetadata = await metricMetadataPromise;
    snappedTimeSpec = buildSnappedTimeSpec(
      givenTimeSpec,
      RAQIV2MetricGranularity.OneDay,
      determineLatestAvailableTime(metricMetadata),
    );
  }

  const snappedRequestBase: RAQIV2CombinedUIQueryRequestWithoutMetric = {
    resource,
    limit,
    granularity, // start and end time will be overridden
    filter: apiFilters.length ? apiFilters : undefined,
    timeSpec: snappedTimeSpec,
  };

  const fetchPeriodSummaryForRequest =
    resolvedOptions.fetchPeriodSummary === true &&
    ((apiBreakdownBase.length === 0 && topNPseudoBreakdown.length === 0) ||
      resolvedOptions.fetchTotalSeries === true) &&
    metricFanoutPseudoBreakdown.length === 0;
  // ACE can rank once by an explicit metric and reuse the selected values for
  // every displayed variant, including combined comparisons. Scoped variant
  // filters and explicit limits still use the existing paths.
  const rankedVariantFanout =
    resolvedOptions.enableAceVariantFanout === true &&
    metricFanoutFromVariant !== undefined &&
    Array.isArray(apiMetrics) &&
    topNPseudoBreakdown.length > 0 &&
    topNPseudoBreakdown.every(({ config }) => config.orderConfig?.metric) &&
    metricFanoutPseudoFilters.length === 0 &&
    limit == null
      ? { metric: uiMetric, breakdownSpec: buildVariantBreakdownSpec(metricFanoutFromVariant) }
      : undefined;
  return executeWithPeriodSummaries({
    client: clients.platformGatewayRAQIClient,
    onPartialFailure: clients.onPartialFailure,
    plan: fetchPeriodSummaryForRequest
      ? {
          request: {
            ...snappedRequestBase,
            // Summaries describe the independent total, including Other.
            filter: otherSeriesScopeFilters.length > 0 ? otherSeriesScopeFilters : undefined,
          },
          metric: metricForTotalSeries,
          comparison: fetchComparison,
        }
      : undefined,
    execute: async () => {
      const aceRankResponse = await makeTopNRankAceRequest({
        clients,
        request: snappedRequestBase,
        metric: metricForTotalSeries,
        apiBreakdown: apiBreakdownBase,
        topNBreakdownConfigs: topNPseudoBreakdown.map(({ config }) => config),
        variantFanout: rankedVariantFanout,
        otherSeriesSelection,
        fetchTotalSeries: resolvedOptions.fetchTotalSeries,
        comparison: fetchComparison,
        // Legacy discovery uses the full primary timeSpec, even when the
        // display config supplies a shorter trailing window.
        useFullPrimaryRankWindow:
          shouldFillMissingDatapoints ||
          rankedVariantFanout !== undefined ||
          metricFanoutPseudoFilters.length > 0 ||
          (limit != null && fetchComparison?.mode === FetchComparisonSeriesMode.Combined),
        legacyOnlyFeatures: {
          hasLabelOrderedBreakdown: topNPseudoBreakdown.some(
            ({ config }) => !config.orderConfig?.metric,
          ),
          hasMetricFanoutBreakdown:
            metricFanoutPseudoBreakdown.length > 0 && rankedVariantFanout === undefined,
        },
      });
      if (aceRankResponse !== null) {
        const responses = rankedVariantFanout
          ? normalizeVariantBreakdownValues(
              aceRankResponse,
              buildVariantDisplayMap(metricFanoutPseudoBreakdown),
            )
          : aceRankResponse;
        if (shouldFillMissingDatapoints) {
          return fillMissingDataPointsForQueryResponses(
            snappedRequestBase,
            await metricMetadataPromise,
            responses,
            fetchComparison,
            granularity,
            allAPIMetrics,
          );
        }
        return responses;
      }

      // ACE-ineligible requests retain the legacy companion-query behavior. Keep
      // selection filters off the shared base so the total remains unfiltered,
      // then add Contains only to main and NotContains only to Other.
      snappedRequestBase.filter =
        otherSeriesScopeFilters.length > 0 ? otherSeriesScopeFilters : undefined;
      const legacyOtherSeriesNotContainsFilters = otherSeriesSelectionFilters.map((filter) => ({
        ...filter,
        operation: RAQIV2FilterOperation.NotContains,
      }));

      const {
        breakdown: topNApiBreakdowns,
        mainFilters: topNApiFilters,
        otherFilters: otherTopNApiFilters,
      } = await processTopNBreakdowns(topNPseudoBreakdown, clients, {
        ...snappedRequestBase,
        metric: metricForTotalSeries,
      });

      // Do not make the request if there are no values.
      if (topNApiFilters.some((filter) => filter.values.length === 0)) {
        return {
          response: { values: [] },
        };
      }

      const apiBreakdown = [...apiBreakdownBase, ...topNApiBreakdowns];
      snappedRequestBase.breakdown = apiBreakdown || undefined;

      // Scope of the initial ACE variant fanout rollout (DSA-5784): standard
      // metrics with a metric-fanout pseudo *breakdown* (e.g. percentile) and no
      // competing concerns. Intentionally excluded for now, each falling back to
      // the legacy client-side fanout:
      //   - metric-fanout pseudo *filters* (e.g. a single selected percentile, and
      //     custom-events aggregation-as-identity which always injects one) —
      //     routing these through ACE needs AFC/ACE filter-side resolution and is
      //     tracked as a separate follow-up.
      //   - Total series and NotContains other-series, which the single fanout DAG
      //     does not yet model.
      //   - "Other" topN buckets and a query-level `limit`: this variant-fanout
      //     builder does not forward the caller's limit yet, and ACE rejects
      //     limits combined with explicit Other-series requests.
      const canUseAceVariantFanout =
        resolvedOptions.enableAceVariantFanout === true &&
        Array.isArray(apiMetrics) &&
        metricFanoutPseudoBreakdown.length > 0 &&
        metricFanoutPseudoFilters.length === 0 &&
        !resolvedOptions.fetchTotalSeries &&
        otherTopNApiFilters.length === 0 &&
        legacyOtherSeriesNotContainsFilters.length === 0 &&
        limit == null;

      if (canUseAceVariantFanout) {
        const aceFilters = apiFilters.concat(topNApiFilters);
        const [aceResponse, metricMetadata] = await Promise.all([
          makeStandardMetricVariantFanoutRequest({
            snappedRequestBase,
            metric: uiMetric,
            apiBreakdown,
            apiFilters: aceFilters,
            metricFanoutPseudoBreakdown,
            clients,
            comparison: fetchComparison,
          }),
          metricMetadataPromise,
        ]);

        if (shouldFillMissingDatapoints) {
          return fillMissingDataPointsForQueryResponses(
            snappedRequestBase,
            metricMetadata,
            aceResponse,
            fetchComparison,
            granularity,
            allAPIMetrics,
          );
        }

        return aceResponse;
      }

      const [{ mainResponse, totalResponse }, metricMetadata] = await Promise.all([
        makeMainAndTotalAndOtherRequests(
          snappedRequestBase,
          { apiMetrics, metricForTotalSeries, allAPIMetrics },
          apiBreakdown,
          metricFanoutPseudoBreakdown,
          clients,
          resolvedOptions,
          topNApiFilters.concat(otherSeriesSelectionFilters),
          otherTopNApiFilters.concat(legacyOtherSeriesNotContainsFilters),
        ),
        metricMetadataPromise,
      ]);

      // Apply data filling if enabled (with transparent fallback on metadata failure)
      if (shouldFillMissingDatapoints) {
        const filledResponses = fillMissingDataPointsForResponse(
          snappedRequestBase,
          metricMetadata,
          mainResponse,
          totalResponse,
          fetchComparison,
          granularity,
          allAPIMetrics,
        );
        return filledResponses;
      }

      const responses = {
        response: mainResponse.result,
        comparisonResponse: mainResponse.comparisonResult,
        totalSeriesResponse: totalResponse?.result ?? undefined,
        totalSeriesComparisonResponse: totalResponse?.comparisonResult,
      };
      return responses;
    },
  });
};

export default makeRAQIV2Request;
