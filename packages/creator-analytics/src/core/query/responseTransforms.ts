import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import type {
  AnalyticsQueryGatewayAPIBreakdownValue,
  AnalyticsQueryGatewayAPIDataPoint,
  AnalyticsQueryGatewayAPIDimensionValuesResult,
  AnalyticsQueryGatewayAPIMetricMetadataResult,
  AnalyticsQueryGatewayAPIQueryResult,
  AnalyticsQueryGatewayPeriodSummary,
  CoreQueryFilter,
} from '../client/gatewayClient';
import {
  AnalyticsChartResourceType,
  AnalyticsGranularity,
  AnalyticsMetricValueType,
  type AnalyticsChartResource,
} from '../types/protocol';
import {
  getComparisonRange,
  type CoreComparisonRangeSpec,
  type CoreComparisonRangeTimeSpec,
} from '../utils/comparisonRange';
import { TOP_N_OTHER_BREAKDOWN_VALUE } from '../utils/dimensionRenderer';
import { DAY_MS, HALF_HOUR_MS, HOUR_MS, MINUTE_MS, WEEK_MS } from '../utils/time';
import { isAnalyticsAbortError } from './queryPolicy';

export type CoreAnalyticsQueryResponses = {
  response: AnalyticsQueryGatewayAPIQueryResult | null;
  comparisonResponse?: AnalyticsQueryGatewayAPIQueryResult;
  totalSeriesResponse?: AnalyticsQueryGatewayAPIQueryResult;
  totalSeriesComparisonResponse?: AnalyticsQueryGatewayAPIQueryResult;
  periodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
  comparisonPeriodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
};

export type CoreQueryResultWithComparison = {
  result: AnalyticsQueryGatewayAPIQueryResult | null;
  comparisonResult?: AnalyticsQueryGatewayAPIQueryResult;
};

export type CoreCombinedAnalyticsQueryResponses = {
  response: AnalyticsQueryGatewayAPIQueryResult | null;
  comparisonResponse?: AnalyticsQueryGatewayAPIQueryResult;
  periodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
  comparisonPeriodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
};

/** Do not narrow a dimension's own option lookup to its current selection. */
export const cleanDimensionValueScopingFilters = <
  T extends { dimension: string; values?: readonly string[] },
>(
  filter: readonly T[] | undefined,
  dimension: string,
): T[] | undefined => {
  const cleaned = filter?.filter((entry) => entry.dimension !== dimension && entry.values?.length);
  return cleaned?.length ? cleaned : undefined;
};

/** Multiple namespaces can return the same dimension; preserve the first label per value. */
export const mergeDimensionValuesResponse = (
  values: AnalyticsQueryGatewayAPIDimensionValuesResult['values'],
  dimension: string,
): AnalyticsQueryGatewayAPIBreakdownValue[] | null => {
  const matching = values?.filter((entry) => entry.dimension?.name === dimension);
  if (!matching?.length) {
    return null;
  }
  const seen = new Set<string>();
  return matching
    .flatMap((entry) => entry.values ?? [])
    .filter(({ value }) => {
      if (!value || seen.has(value)) {
        return false;
      }
      seen.add(value);
      return true;
    });
};

export const combineAnalyticsQueryResponses = (
  responses: CoreAnalyticsQueryResponses,
): CoreCombinedAnalyticsQueryResponses => {
  const hasResponse = responses.response ?? responses.totalSeriesResponse;
  const hasComparison = responses.totalSeriesComparisonResponse ?? responses.comparisonResponse;
  return {
    response: hasResponse
      ? {
          values: [
            ...(responses.totalSeriesResponse?.values ?? []),
            ...(responses.response?.values ?? []),
          ],
        }
      : null,
    comparisonResponse: hasComparison
      ? {
          values: [
            ...(responses.totalSeriesComparisonResponse?.values ?? []),
            ...(responses.comparisonResponse?.values ?? []),
          ],
        }
      : undefined,
    periodSummary: responses.periodSummary,
    comparisonPeriodSummary: responses.comparisonPeriodSummary,
  };
};

/** Strip grouping from the independent total, even if a shared gateway returned labeled rows.
 * Duration buckets are the horizontal axis itself, so those labels must survive. */
export const normalizeTotalSeries = (
  result: AnalyticsQueryGatewayAPIQueryResult,
  isDurationBucket: (dimension: string) => boolean,
): AnalyticsQueryGatewayAPIQueryResult => ({
  values: result.values?.map((row) => ({
    ...row,
    breakdownValue:
      row.breakdownValue?.filter(({ dimension }) => dimension && isDurationBucket(dimension)) ?? [],
  })),
});

export const sliceAnalyticsQueryResultByTimeRange = (
  result: AnalyticsQueryGatewayAPIQueryResult,
  startTime: Date,
  endTime: Date,
  keepTimeless = false,
): AnalyticsQueryGatewayAPIQueryResult => {
  if (!result.values) {
    return {};
  }
  const startTimestamp = startTime.getTime();
  const endTimestamp = endTime.getTime();
  return {
    values: result.values.map((metricValue) => ({
      breakdownValue: metricValue.breakdownValue?.map((value) => ({ ...value })),
      dataPoints: metricValue.dataPoints?.filter((dataPoint) => {
        if (!dataPoint.time) {
          // Ungrouped DAG outputs (for example duration buckets) are not a time series.
          return keepTimeless;
        }
        const dataPointTimestamp = new Date(dataPoint.time).getTime();
        return dataPointTimestamp >= startTimestamp && dataPointTimestamp <= endTimestamp;
      }),
    })),
  };
};

/**
 * Labels an un-broken-down remainder response as the synthetic TopN Other
 * bucket.
 *
 * Takes the remainder dimensions directly rather than the `NotContains` filters
 * that produced them: only the dimension names matter here, and asking for the
 * whole filter forces callers that have no real filter list (the ACE rank path,
 * where the remainder comes from a dynamic binding) to fabricate placeholder
 * filters just to pass the dimension through.
 */
export const processUngroupedOtherResponse = (
  otherResponse: AnalyticsQueryGatewayAPIQueryResult | undefined | null,
  otherDimensions: readonly string[],
): AnalyticsQueryGatewayAPIQueryResult | null => {
  if (!otherResponse) {
    return null;
  }

  const otherBreakdownEntries = otherDimensions.map((dimension) => ({
    dimension,
    value: TOP_N_OTHER_BREAKDOWN_VALUE,
  }));
  const values = otherResponse.values ?? [];
  if (values.length === 0) {
    return null;
  }

  const otherSeries = values.map((value) => ({
    ...value,
    breakdownValue: [...(value.breakdownValue ?? []), ...otherBreakdownEntries],
  }));
  return { values: otherSeries };
};

/**
 * Only real universes can request the backend period summary. Placeholder
 * universe IDs (0 and the uninitialized -1) and other resources keep the
 * client-side summary.
 */
export const isPeriodSummaryResource = (resource: AnalyticsChartResource): boolean =>
  resource.type === AnalyticsChartResourceType.Universe && resource.id > 0;

export type CorePeriodSummaryPlan<
  TMetric extends string = string,
  TResource extends AnalyticsChartResource = AnalyticsChartResource,
  TFilter = readonly CoreQueryFilter[],
> = {
  readonly request: {
    readonly resource: TResource;
    readonly timeSpec: CoreComparisonRangeTimeSpec;
    readonly filter?: TFilter;
    readonly limit?: number;
  };
  readonly metric: TMetric;
  readonly comparison?: CoreComparisonRangeSpec;
};

type PeriodSummaryClient<
  TMetric extends string,
  TResource extends AnalyticsChartResource,
  TGranularity extends AnalyticsGranularity,
  TFilter,
> = {
  readonly getPeriodSummary?: (
    queryRequest: {
      resource: TResource;
      metric: TMetric;
      granularity: TGranularity;
      startTime: Date;
      endTime: Date;
      breakdown: undefined;
      filter?: TFilter;
      limit?: number;
    },
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayPeriodSummary | undefined>;
};

const fetchCorePeriodSummaries = async <
  TMetric extends string,
  TResource extends AnalyticsChartResource,
  TGranularity extends AnalyticsGranularity,
  TFilter,
>(
  { request, metric, comparison }: CorePeriodSummaryPlan<TMetric, TResource, TFilter>,
  client: PeriodSummaryClient<TMetric, TResource, TGranularity, TFilter>,
  noneGranularity: Extract<TGranularity, typeof AnalyticsGranularity.None>,
  onPartialFailure?: () => void,
  signal?: AbortSignal,
): Promise<Pick<CoreAnalyticsQueryResponses, 'periodSummary' | 'comparisonPeriodSummary'>> => {
  const { timeSpec, ...requestBase } = request;
  const summaryRequest = {
    ...requestBase,
    breakdown: undefined,
    metric,
    granularity: noneGranularity,
    startTime: timeSpec.startTime,
    endTime: timeSpec.endTime,
  };
  const comparisonRange = comparison
    ? getComparisonRange(
        timeSpec,
        comparison.granularity,
        comparison.relativeOffset,
        comparison.customStartDate,
      )
    : undefined;

  // Summaries are optional enrichment, never a reason to discard the primary chart.
  // Cancellation is different: the whole request belongs to the cancelling observer.
  const fetchSummary = async (query: typeof summaryRequest) => {
    try {
      return await (signal !== undefined
        ? client.getPeriodSummary?.(query, signal)
        : client.getPeriodSummary?.(query));
    } catch (err) {
      if (signal?.aborted || isAnalyticsAbortError(err)) {
        throw err;
      }
      onPartialFailure?.();
      return null;
    }
  };

  const [periodSummary, comparisonPeriodSummary] = await Promise.all([
    fetchSummary(summaryRequest),
    comparisonRange
      ? fetchSummary({
          ...summaryRequest,
          startTime: comparisonRange.comparisonStartDate,
          endTime: comparisonRange.comparisonEndDate,
        })
      : Promise.resolve(undefined),
  ]);
  return { periodSummary, comparisonPeriodSummary };
};

/** Starts optional summary reads independently of chart execution and enriches every result. */
export const executeWithPeriodSummaries = async <
  TMetric extends string = string,
  TResource extends AnalyticsChartResource = AnalyticsChartResource,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
  TFilter = readonly CoreQueryFilter[],
>({
  plan,
  client,
  execute,
  noneGranularity,
  periodSummaryOnly = false,
  onPartialFailure,
  signal,
}: {
  readonly plan?: CorePeriodSummaryPlan<TMetric, TResource, TFilter>;
  readonly client: PeriodSummaryClient<TMetric, TResource, TGranularity, TFilter>;
  readonly execute: () => Promise<CoreAnalyticsQueryResponses>;
  readonly noneGranularity: Extract<TGranularity, typeof AnalyticsGranularity.None>;
  readonly periodSummaryOnly?: boolean;
  readonly onPartialFailure?: () => void;
  readonly signal?: AbortSignal;
}): Promise<CoreAnalyticsQueryResponses> => {
  const summaries = plan
    ? fetchCorePeriodSummaries(plan, client, noneGranularity, onPartialFailure, signal)
    : Promise.resolve(undefined);
  // Inactive tabs can skip the series only when the optional summary actually
  // supplied a value. Otherwise compute the same average as the active chart.
  if (periodSummaryOnly) {
    const result = await summaries;
    throwIfAborted(signal);
    if (result?.periodSummary) {
      return { response: null, ...result };
    }
  }
  const [responses, periodSummaries] = await Promise.all([execute(), summaries]);
  return periodSummaries ? { ...responses, ...periodSummaries } : responses;
};

const SUPPORTED_FILL_GRANULARITIES = [
  AnalyticsGranularity.OneMinute,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneDay,
  AnalyticsGranularity.OneWeek,
] as const;

type SupportedFillGranularity = (typeof SUPPORTED_FILL_GRANULARITIES)[number];

const SUPPORTED_FILL_GRANULARITY_SET: ReadonlySet<string> = new Set(SUPPORTED_FILL_GRANULARITIES);

export const isSupportedFillGranularity = (
  granularity: AnalyticsGranularity,
): granularity is SupportedFillGranularity => SUPPORTED_FILL_GRANULARITY_SET.has(granularity);

const FILL_GRANULARITY_TO_MS: Record<SupportedFillGranularity, number> = {
  [AnalyticsGranularity.OneMinute]: MINUTE_MS,
  [AnalyticsGranularity.OneHour]: HOUR_MS,
  [AnalyticsGranularity.HalfHour]: HALF_HOUR_MS,
  [AnalyticsGranularity.OneDay]: DAY_MS,
  [AnalyticsGranularity.OneWeek]: WEEK_MS,
};

const createDefaultDataPoint = (
  time: Date,
  valueType: AnalyticsMetricValueType,
): AnalyticsQueryGatewayAPIDataPoint => {
  switch (valueType) {
    case AnalyticsMetricValueType.Numeric:
      return {
        time: time.toISOString(),
        value: 0,
      };
    case AnalyticsMetricValueType.String:
    case AnalyticsMetricValueType.StringArray:
      return {
        time: time.toISOString(),
        stringValues: [],
      };
    default: {
      const exhaustiveCheck: never = valueType;
      throw new Error(`Unsupported value type: ${String(exhaustiveCheck)}`);
    }
  }
};

const generateFillTimestamps = (
  startTime: Date,
  endTime: Date,
  granularity: SupportedFillGranularity,
): Date[] => {
  const timeSpan = FILL_GRANULARITY_TO_MS[granularity];
  const timestamps: Date[] = [];
  const endTimestamp = endTime.getTime();

  for (let current = startTime.getTime(); current <= endTimestamp; current += timeSpan) {
    timestamps.push(new Date(current));
  }

  return timestamps;
};

const findLatestTimestampInResponse = (
  mainResponse: CoreQueryResultWithComparison,
  totalResponse: CoreQueryResultWithComparison | undefined | null,
): Date | null => {
  let latestTimestamp: Date | null = null;
  const responses = [
    mainResponse.result,
    mainResponse.comparisonResult,
    totalResponse?.result,
    totalResponse?.comparisonResult,
  ].filter((response): response is AnalyticsQueryGatewayAPIQueryResult => response != null);

  responses.forEach((response) => {
    response.values?.forEach((metricValue) => {
      metricValue.dataPoints?.forEach((dataPoint) => {
        if (dataPoint.time) {
          const currentTimestamp = new Date(dataPoint.time);
          if (latestTimestamp === null || currentTimestamp > latestTimestamp) {
            latestTimestamp = currentTimestamp;
          }
        }
      });
    });
  });

  return latestTimestamp;
};

export const determineLatestAvailableTime = (
  metricMetadata: AnalyticsQueryGatewayAPIMetricMetadataResult | null,
): Date | undefined => {
  if (!metricMetadata) {
    return undefined;
  }

  const latestAvailableTimes =
    metricMetadata.metadata
      ?.map((m) => (m.latestAvailableTime ? new Date(m.latestAvailableTime) : null))
      .filter((time): time is Date => time !== null) ?? [];

  if (latestAvailableTimes.length > 0) {
    return new Date(Math.max(...latestAvailableTimes.map((t) => t.getTime())));
  }
  return undefined;
};

const determineFillEndTime = (
  metricMetadata: AnalyticsQueryGatewayAPIMetricMetadataResult | null,
  requestedEndTime: Date,
  mainResponse: CoreQueryResultWithComparison,
  totalResponse: CoreQueryResultWithComparison | undefined | null,
): Date | null => {
  const latestAvailableOnAnySeries = determineLatestAvailableTime(metricMetadata);
  if (latestAvailableOnAnySeries) {
    return new Date(Math.min(requestedEndTime.getTime(), latestAvailableOnAnySeries.getTime()));
  }

  const latestResponseTimestamp = findLatestTimestampInResponse(mainResponse, totalResponse);
  if (latestResponseTimestamp) {
    if (metricMetadata !== null) {
      // Streaming sources (e.g. VictoriaMetrics) can report metadata without a landed time;
      // fill through the requested end. A failed metadata lookup cannot make that guarantee.
      return requestedEndTime;
    }
    return new Date(Math.min(requestedEndTime.getTime(), latestResponseTimestamp.getTime()));
  }

  return null;
};

export const fillMissingAnalyticsDataPoints = <TMetric extends string = string>(
  result: AnalyticsQueryGatewayAPIQueryResult | null,
  startTime: Date,
  endTime: Date,
  granularity: AnalyticsGranularity,
  metrics: readonly TMetric[],
  resolveValueType: (metric: TMetric) => AnalyticsMetricValueType,
  onMismatchError?: (message: string) => void,
): AnalyticsQueryGatewayAPIQueryResult | null => {
  if (!result?.values || !isSupportedFillGranularity(granularity)) {
    return result;
  }

  const allRequiredTimestamps = generateFillTimestamps(startTime, endTime, granularity).map(
    (date) => ({
      date,
      time: date.getTime(),
    }),
  );

  try {
    let valueType: AnalyticsMetricValueType | undefined;
    const updatedValues = result.values.map((metricValue) => {
      const existingPoints = (metricValue.dataPoints ?? []).map((point) => ({
        point,
        time: point.time ? new Date(point.time).getTime() : null,
      }));
      const existingTimestamps = new Set(existingPoints.map(({ time }) => time));

      const missingTimestamps = allRequiredTimestamps.filter(
        ({ time }) => !existingTimestamps.has(time),
      );

      if (missingTimestamps.length === 0) {
        return metricValue;
      }

      if (valueType === undefined) {
        const firstMetric = metrics[0];
        if (firstMetric === undefined) {
          throw new Error('At least one metric is required to fill missing data points');
        }
        valueType = resolveValueType(firstMetric);
        if (!metrics.every((m) => resolveValueType(m) === valueType)) {
          onMismatchError?.(
            'All metrics must have the same value type to fill missing data points',
          );
          throw new Error('All metrics must have the same value type to fill missing data points');
        }
      }

      const fillValueType = valueType;
      const newDataPoints = missingTimestamps.map(({ date, time }) => ({
        point: createDefaultDataPoint(date, fillValueType),
        time,
      }));

      const allDataPoints = [...existingPoints, ...newDataPoints]
        .sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
        .map(({ point }) => point);

      return {
        ...metricValue,
        dataPoints: allDataPoints,
      };
    });

    return {
      ...result,
      values: updatedValues,
    };
  } catch {
    return result;
  }
};

export const fillMissingDataPointsForResponses = <TMetric extends string = string>({
  timeSpec,
  metricMetadata,
  mainResponse,
  totalResponse,
  fetchComparison,
  granularity,
  metrics,
  resolveValueType,
  onMismatchError,
}: {
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly metricMetadata: AnalyticsQueryGatewayAPIMetricMetadataResult | null;
  readonly mainResponse: CoreQueryResultWithComparison;
  readonly totalResponse: CoreQueryResultWithComparison | undefined | null;
  readonly fetchComparison: CoreComparisonRangeSpec | undefined;
  readonly granularity: AnalyticsGranularity;
  readonly metrics: readonly TMetric[];
  readonly resolveValueType: (metric: TMetric) => AnalyticsMetricValueType;
  readonly onMismatchError?: (message: string) => void;
}): CoreAnalyticsQueryResponses => {
  const { startTime, endTime } = timeSpec;
  const fillEndTime = determineFillEndTime(metricMetadata, endTime, mainResponse, totalResponse);

  if (!fillEndTime) {
    return {
      response: mainResponse.result,
      comparisonResponse: mainResponse.comparisonResult,
      totalSeriesResponse: totalResponse?.result ?? undefined,
      totalSeriesComparisonResponse: totalResponse?.comparisonResult,
    };
  }

  let comparisonFillStartTime = startTime;
  let comparisonFillEndTime = fillEndTime;

  if (fetchComparison) {
    const { comparisonStartDate, comparisonEndDate } = getComparisonRange(
      timeSpec,
      fetchComparison.granularity,
      fetchComparison.relativeOffset,
      fetchComparison.customStartDate,
    );
    comparisonFillStartTime = comparisonStartDate;
    comparisonFillEndTime = new Date(Math.min(fillEndTime.getTime(), comparisonEndDate.getTime()));
  }

  return {
    response: fillMissingAnalyticsDataPoints(
      mainResponse.result,
      startTime,
      fillEndTime,
      granularity,
      metrics,
      resolveValueType,
      onMismatchError,
    ),
    comparisonResponse:
      fillMissingAnalyticsDataPoints(
        mainResponse.comparisonResult ?? null,
        comparisonFillStartTime,
        comparisonFillEndTime,
        granularity,
        metrics,
        resolveValueType,
        onMismatchError,
      ) ?? undefined,
    totalSeriesResponse:
      fillMissingAnalyticsDataPoints(
        totalResponse?.result ?? null,
        startTime,
        fillEndTime,
        granularity,
        metrics,
        resolveValueType,
        onMismatchError,
      ) ?? undefined,
    totalSeriesComparisonResponse:
      fillMissingAnalyticsDataPoints(
        totalResponse?.comparisonResult ?? null,
        comparisonFillStartTime,
        comparisonFillEndTime,
        granularity,
        metrics,
        resolveValueType,
        onMismatchError,
      ) ?? undefined,
  };
};
