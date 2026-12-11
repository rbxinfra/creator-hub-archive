import type { CoreQueryFilter } from '../client/gatewayClient';
import type { CoreSubcontextExecutionContext } from '../layout/AnalyticsControlledSubcontext';
import type { MetricMetadata } from '../types/metadata';
import type { AnalyticsDateRangeType, AnalyticsGranularity } from '../types/protocol';
import { calculateDatesFromRangeType } from '../utils/dateRange';
import { supportsCoreMetricDimension } from '../utils/metricVariant';
import { getClosestAllowedGranularity } from '../utils/seriesGranularities';

type ListOverride<T> =
  | { readonly override: readonly T[]; readonly intersect?: never }
  | { readonly intersect: readonly T[]; readonly override?: never };

export type CoreMetricQueryOverrides = {
  readonly limit?: { readonly override: number };
  readonly breakdown?: ListOverride<string>;
  readonly filter?: ListOverride<CoreQueryFilter>;
  readonly granularity?: { readonly override: AnalyticsGranularity };
  readonly dateRange?: { readonly override: { readonly rangeType: AnalyticsDateRangeType } };
};

export const isValidMetricQueryLimit = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/** Intersections are ordered: chart-authored dimensions precede the surface breakdown. */
export function applyListOverride<T>(base: readonly T[] | undefined, change: ListOverride<T>) {
  return change.override ?? [...change.intersect, ...(base ?? [])];
}

export const supportedMetricFilters = (
  metric: MetricMetadata,
  filters?: readonly CoreQueryFilter[],
) => filters?.filter(({ dimension }) => supportsCoreMetricDimension(metric, dimension));

export function resolveEffectiveMetricQuery(
  metric: MetricMetadata,
  context: CoreSubcontextExecutionContext,
  options: {
    readonly overrides?: CoreMetricQueryOverrides;
    readonly additionalFilters?: readonly CoreQueryFilter[];
    readonly fixedBreakdown?: readonly string[];
    readonly disableSurfaceBreakdown?: boolean;
  } = {},
) {
  const { overrides } = options;
  if (overrides?.limit !== undefined && !isValidMetricQueryLimit(overrides.limit.override)) {
    throw new Error('Invalid metric query limit: expected a positive safe integer.');
  }
  const range = overrides?.dateRange?.override.rangeType;
  const dates =
    range && range !== context.timeSpec.rangeType
      ? calculateDatesFromRangeType({
          rangeType: range,
          maxEndDate: context.timeSpec.endTime,
          minStartDate: context.timeSpec.startTime,
          customMinTime: context.timeSpec.startTime.getTime(),
          customMaxTime: context.timeSpec.endTime.getTime(),
        })
      : undefined;
  const timeSpec =
    dates && range
      ? {
          ...context.timeSpec,
          rangeType: range,
          startTime: dates.startDate,
          endTime: dates.endDate,
        }
      : context.timeSpec;
  const baseBreakdown =
    options.fixedBreakdown ??
    (options.disableSurfaceBreakdown
      ? []
      : context.breakdown?.filter((dim) => supportsCoreMetricDimension(metric, dim)));
  const baseFilter = supportedMetricFilters(metric, context.filter);
  const filtered = overrides?.filter ? applyListOverride(baseFilter, overrides.filter) : baseFilter;
  return {
    timeSpec,
    ...(overrides?.limit && { limit: overrides.limit.override }),
    granularity:
      overrides?.granularity?.override ??
      getClosestAllowedGranularity({
        startDate: timeSpec.startTime,
        endDate: timeSpec.endTime,
        granularity: context.granularity,
        supportedGranularities: metric.supportedGranularities,
      }),
    breakdown: overrides?.breakdown
      ? applyListOverride(baseBreakdown, overrides.breakdown)
      : baseBreakdown,
    filter: options.additionalFilters?.length
      ? [...(filtered ?? []), ...options.additionalFilters]
      : filtered,
  };
}
