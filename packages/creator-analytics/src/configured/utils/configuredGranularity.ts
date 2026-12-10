import {
  RAQIV2MetricGranularity,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import {
  resolveSurfaceGranularityState,
  type CoreSurfaceGranularityConfig,
} from '../../core/state/surfaceResolvers';
import type { GranularityConstraintRule, TranslationDescriptor } from '../../core/types/metadata';
import { AnalyticsGranularity, AnalyticsGranularityOrdering } from '../../core/types/protocol';
import {
  NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR,
  getGranularityOptionsForMetricMeta,
  getPageGranularityOptionsFromMeta,
  type CoreGranularityOption,
  type CorePageGranularityOption,
} from '../../core/utils/granularity';
import {
  computeAllowedGranularities,
  getClosestAllowedGranularity,
  getSeriesDefaultGranularity,
} from '../../core/utils/seriesGranularities';
import { isConfiguredDurationBucketDimension } from '../resolvers/resolveDimensionMetadata';
import { resolveMetricMetadata } from '../resolvers/resolveMetricMetadata';

const ANALYTICS_GRANULARITY_TO_CONFIG_ENUM: Readonly<
  Record<AnalyticsGranularity, RAQIV2MetricGranularity>
> = {
  [AnalyticsGranularity.OneMinute]: RAQIV2MetricGranularity.OneMinute,
  [AnalyticsGranularity.HalfHour]: RAQIV2MetricGranularity.HalfHour,
  [AnalyticsGranularity.OneHour]: RAQIV2MetricGranularity.OneHour,
  [AnalyticsGranularity.OneDay]: RAQIV2MetricGranularity.OneDay,
  [AnalyticsGranularity.OneWeek]: RAQIV2MetricGranularity.OneWeek,
  [AnalyticsGranularity.OneMonth]: RAQIV2MetricGranularity.OneMonth,
  [AnalyticsGranularity.None]: RAQIV2MetricGranularity.None,
};

export const toConfigGranularity = (granularity: AnalyticsGranularity): RAQIV2MetricGranularity =>
  ANALYTICS_GRANULARITY_TO_CONFIG_ENUM[granularity];

export const ConfiguredUIIntervalGranularities = [
  RAQIV2MetricGranularity.OneMonth,
  RAQIV2MetricGranularity.OneWeek,
  RAQIV2MetricGranularity.OneDay,
  RAQIV2MetricGranularity.OneHour,
  RAQIV2MetricGranularity.HalfHour,
  RAQIV2MetricGranularity.OneMinute,
] as const;

export const ConfiguredUIGranularities = [
  ...ConfiguredUIIntervalGranularities,
  RAQIV2MetricGranularity.None,
] as const;

export const computeConfiguredAllowedGranularities = (params: {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly granularities: readonly RAQIV2MetricGranularity[];
}): RAQIV2MetricGranularity[] => computeAllowedGranularities(params).map(toConfigGranularity);

export const getConfiguredClosestAllowedGranularity = (params: {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly granularity: RAQIV2MetricGranularity;
  readonly supportedGranularities?: readonly RAQIV2MetricGranularity[];
}): RAQIV2MetricGranularity => toConfigGranularity(getClosestAllowedGranularity(params));

export const getConfiguredSeriesDefaultGranularity = (
  startDate: Date,
  endDate: Date,
): RAQIV2MetricGranularity => toConfigGranularity(getSeriesDefaultGranularity(startDate, endDate));

export const resolveConfiguredSurfaceGranularityState = (params: {
  readonly rawGranularity: RAQIV2MetricGranularity | null | undefined;
  readonly granularityConfig?: CoreSurfaceGranularityConfig;
  readonly defaultGranularity?: RAQIV2MetricGranularity;
  readonly startDate: Date;
  readonly endDate: Date;
}): RAQIV2MetricGranularity => toConfigGranularity(resolveSurfaceGranularityState(params));

// Keep the same display order for core and configured granularity selectors.
export const ConfiguredGranularityOrdering: readonly RAQIV2MetricGranularity[] =
  AnalyticsGranularityOrdering.map(toConfigGranularity);

export const getConfiguredGranularityOptionsForMetric = <TKey = TranslationDescriptor>({
  metric,
  startDate,
  endDate,
  breakdown,
  configConstraints,
  mapTranslationKey,
  currentHourDate,
}: {
  metric: TRAQIV2UIMetric;
  startDate: Date;
  endDate: Date;
  breakdown?: readonly TRAQIV2Dimension[];
  configConstraints?: Readonly<
    Partial<Record<RAQIV2MetricGranularity, readonly GranularityConstraintRule[]>>
  >;
  mapTranslationKey: (descriptor: TranslationDescriptor) => TKey;
  currentHourDate?: Date;
}): CoreGranularityOption<RAQIV2MetricGranularity, TKey>[] => {
  const coreOptions = getGranularityOptionsForMetricMeta({
    metricMeta: resolveMetricMetadata(metric),
    startDate,
    endDate,
    breakdown,
    isDurationBucketDimension: isConfiguredDurationBucketDimension,
    configConstraints,
    needsBreakdownMessageKey: mapTranslationKey(NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR),
    currentHourDate,
  });

  return coreOptions.map(({ granularity, ...option }) => ({
    ...option,
    granularity: toConfigGranularity(granularity),
  }));
};

export const getConfiguredPageGranularityOptions = <TKey = TranslationDescriptor>({
  metrics,
  startDate,
  endDate,
  breakdown,
  configOptions,
  configConstraints,
  mapTranslationKey,
  currentHourDate,
}: {
  metrics: readonly TRAQIV2UIMetric[];
  startDate: Date;
  endDate: Date;
  breakdown?: readonly TRAQIV2Dimension[];
  configOptions?: readonly RAQIV2MetricGranularity[];
  configConstraints?: Readonly<
    Partial<Record<RAQIV2MetricGranularity, readonly GranularityConstraintRule[]>>
  >;
  mapTranslationKey: (descriptor: TranslationDescriptor) => TKey;
  currentHourDate?: Date;
}): CorePageGranularityOption<RAQIV2MetricGranularity, TKey>[] => {
  const coreOptions = getPageGranularityOptionsFromMeta({
    metricsMeta: metrics.map((metric) => resolveMetricMetadata(metric)),
    startDate,
    endDate,
    breakdown,
    isDurationBucketDimension: isConfiguredDurationBucketDimension,
    configOptions,
    configConstraints,
    needsBreakdownMessageKey: mapTranslationKey(NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR),
    currentHourDate,
  });

  return coreOptions.map(({ granularity, ...option }) => ({
    ...option,
    granularity: toConfigGranularity(granularity),
  }));
};
