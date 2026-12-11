import {
  RAQIV2Metric,
  RAQIV2MetricDisplayConfig,
  RAQIV2MetricGranularity,
  RAQIV2MetricToSupportedDimensions,
  RAQIV2MetricToSupportedGranularities,
  RAQIV2MetricToSupportsPeriodSummary,
  RAQIV2MetricValueType,
  RAQIV2UIMetric,
  RAQIV2UIMetricToAPIConfig,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Metric,
  type TRAQIV2MetricDisplayConfig,
  type TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import {
  StartDateCategory,
  type MetricApiMapping,
  type MetricMetadata,
  type NormalizedQuotaConfig,
  type TranslationDescriptor,
} from '../../core/types/metadata';
import { AnalyticsGranularity } from '../../core/types/protocol';
import { normalizeQuotaConfig } from '../../core/utils/quota';
import { getConfiguredMetricDisplayConfig } from '../display/configuredMetricDisplayConfig';

const NON_NUMERIC_UI_METRICS: ReadonlySet<string> = new Set([
  RAQIV2Metric.ThumbnailWinningSegments,
]);

export type ConfiguredNonNumericUIMetric = typeof RAQIV2Metric.ThumbnailWinningSegments;
export type ConfiguredNumericUIMetric = Exclude<TRAQIV2UIMetric, ConfiguredNonNumericUIMetric>;

const ALL_RAQIV2_METRICS: ReadonlySet<string> = new Set(Object.values(RAQIV2Metric));
const ALL_RAQIV2_UI_METRICS: ReadonlySet<string> = new Set(Object.values(RAQIV2UIMetric));

export const isConfiguredRAQIV2Metric = (value: string): value is RAQIV2Metric =>
  ALL_RAQIV2_METRICS.has(value);

export const isConfiguredRAQIV2OnlyUIMetric = (value: string): value is RAQIV2UIMetric =>
  ALL_RAQIV2_UI_METRICS.has(value);

export const isConfiguredRAQIV2UIMetric = (value: string): value is TRAQIV2UIMetric =>
  isConfiguredRAQIV2Metric(value) || isConfiguredRAQIV2OnlyUIMetric(value);

export const isConfiguredNumericUIMetric = (value: string): value is ConfiguredNumericUIMetric =>
  isConfiguredRAQIV2UIMetric(value) &&
  !NON_NUMERIC_UI_METRICS.has(value) &&
  RAQIV2MetricDisplayConfig[value]?.valueType === RAQIV2MetricValueType.Numeric;

// Forward retention's None point is SUM(returned) / SUM(new) over the range:
// a weighted average for the summary and comparison chip, not a cumulative total.
const PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS: ReadonlySet<TRAQIV2Metric> = new Set([
  RAQIV2Metric.ForwardD1Retention,
  RAQIV2Metric.ForwardD7Retention,
  RAQIV2Metric.ForwardD30Retention,
]);

const SUPPORTED_GRANULARITIES_BY_METRIC: Partial<
  Record<TRAQIV2Metric, readonly RAQIV2MetricGranularity[]>
> = RAQIV2MetricToSupportedGranularities;

/**
 * UI choices exclude summary-only None; backend capability checks should use
 * RAQIV2MetricToSupportedGranularities directly. Missing entries stay undefined
 * so callers can distinguish an unknown metric from an empty list.
 */
export const getSelectableGranularitiesForMetric = (
  metric: TRAQIV2Metric,
): readonly RAQIV2MetricGranularity[] | undefined => {
  const supported = SUPPORTED_GRANULARITIES_BY_METRIC[metric];
  if (!supported || !PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS.has(metric)) {
    return supported;
  }
  return supported.filter((granularity) => granularity !== RAQIV2MetricGranularity.None);
};

export const isGranularitySelectableForMetric = (
  metric: TRAQIV2Metric,
  granularity: RAQIV2MetricGranularity,
): boolean => getSelectableGranularitiesForMetric(metric)?.includes(granularity) ?? false;

// Extended Services expose per-minute data. Keep the usual Last 1 Day options
// and add OneMinute (the default same-day list only goes down to half-hour).
const EXTENDED_SERVICES_LAST_1_DAY_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneMinute,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const CONCURRENT_LAST_28_DAYS_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const ERROR_COUNT_LAST_28_DAYS_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const NONE_ONLY_GRANULARITIES: readonly AnalyticsGranularity[] = [AnalyticsGranularity.None];

// Extend this opt-in list as other Extended Services adopt minutely-on-Last-1-Day.
const EXTENDED_SERVICES_MINUTELY_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.BadgeServiceRequests,
  RAQIV2Metric.DataStoreStorageUsageBytes,
  RAQIV2Metric.DataStoreStorageQuotaBytes,
  RAQIV2Metric.DataStoreRequests,
  RAQIV2Metric.DataStoreRequestsByEndpoint,
  RAQIV2Metric.DataStoreRequestsByStatus,
  RAQIV2Metric.DataStoreReadRequests,
  RAQIV2Metric.DataStoreReadRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedReadRequests,
  RAQIV2Metric.DataStoreWriteRequests,
  RAQIV2Metric.DataStoreWriteRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedWriteRequests,
  RAQIV2Metric.DataStoreListRequests,
  RAQIV2Metric.DataStoreListRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedListRequests,
  RAQIV2Metric.DataStoreRemoveRequests,
  RAQIV2Metric.DataStoreRemoveRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedRemoveRequests,
  RAQIV2Metric.MemoryStoreErrorRateAlert,
  RAQIV2Metric.MemoryStoreMemoryQuotaBytes,
  RAQIV2Metric.MemoryStoreMemoryUsageAlert,
  RAQIV2Metric.MemoryStoreMemoryUsageBytes,
  RAQIV2Metric.MemoryStoreRequests,
  RAQIV2Metric.MemoryStoreRequestsByEndpoint,
  RAQIV2Metric.MemoryStoreRequestsByStatus,
  RAQIV2Metric.MemoryStoreRequestUnits,
  RAQIV2Metric.MemoryStoreRequestUnitsByEndpoint,
  RAQIV2Metric.MemoryStoreRequestUnitsQuota,
  RAQIV2Metric.MemoryStoreThrottlingAlert,
  RAQIV2Metric.VideoServiceExclusivePlaybackSeconds,
];

const CONCURRENT_28_DAY_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.ConcurrentPlayers,
  RAQIV2Metric.PeakConcurrentPlayers,
  RAQIV2Metric.ComputeEfficiency,
  RAQIV2Metric.ClientCrashRate15m,
  RAQIV2UIMetric.ClientFps,
  RAQIV2UIMetric.ClientMemoryUsage,
  RAQIV2UIMetric.ClientMemoryUsagePercentage,
  RAQIV2UIMetric.SessionDurationSeconds,
  RAQIV2UIMetric.ServerFrameRate,
  RAQIV2UIMetric.ServerMemoryUsage,
  RAQIV2UIMetric.CoresPerServer,
  RAQIV2UIMetric.ServerCpuTime,
  RAQIV2UIMetric.ServerMemoryUsageV2,
];

// Per-metric overrides replace the usual matrix for specific start-date
// categories, e.g. exposing finer intervals for concurrent players for 28 days.
const buildGranularityOverridesMap = (): ReadonlyMap<
  TRAQIV2UIMetric,
  Readonly<Partial<Record<StartDateCategory, readonly AnalyticsGranularity[]>>>
> => {
  const map = new Map<
    TRAQIV2UIMetric,
    Readonly<Partial<Record<StartDateCategory, readonly AnalyticsGranularity[]>>>
  >();

  for (const metric of EXTENDED_SERVICES_MINUTELY_METRICS) {
    map.set(metric, {
      [StartDateCategory.WithinLast1Day]: EXTENDED_SERVICES_LAST_1_DAY_GRANULARITIES,
    });
  }
  for (const metric of CONCURRENT_28_DAY_METRICS) {
    map.set(metric, {
      [StartDateCategory.WithinLast28Days]: CONCURRENT_LAST_28_DAYS_GRANULARITIES,
    });
  }
  // Only None is appropriate for the server memory by age chart.
  map.set(RAQIV2UIMetric.ServerMemoryUsageByServerAge, {
    [StartDateCategory.WithinLastHour]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast1Day]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast7Days]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast28Days]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast365Days]: NONE_ONLY_GRANULARITIES,
  });
  map.set(RAQIV2Metric.ErrorCount, {
    [StartDateCategory.WithinLast28Days]: ERROR_COUNT_LAST_28_DAYS_GRANULARITIES,
  });

  return map;
};

const GRANULARITY_OVERRIDES_BY_METRIC = buildGranularityOverridesMap();

const resolveApiMapping = (metric: TRAQIV2UIMetric): MetricApiMapping => {
  if (isConfiguredRAQIV2OnlyUIMetric(metric)) {
    const apiConfig = RAQIV2UIMetricToAPIConfig[metric];
    if (apiConfig.dimension === RAQIV2UIPseudoDimension.PercentileType) {
      return {
        kind: 'percentileFanout',
        defaultMetric: apiConfig.defaultMetric,
        dimension: apiConfig.dimension,
        byPercentileType: apiConfig.byPercentileType,
      };
    }
    return {
      kind: 'aggregationFanout',
      defaultMetric: apiConfig.defaultMetric,
      dimension: apiConfig.dimension,
      byAggregationType: apiConfig.byAggregationType,
    };
  }
  return {
    kind: 'direct',
    defaultMetric: metric,
  };
};

const metricMetadataCache = new Map<TRAQIV2UIMetric, MetricMetadata>();

export const resolveMetricMetadata = (metric: TRAQIV2UIMetric): MetricMetadata | undefined => {
  const cached = metricMetadataCache.get(metric);
  if (cached) {
    return cached;
  }

  const baseDisplayConfig: TRAQIV2MetricDisplayConfig | undefined =
    RAQIV2MetricDisplayConfig[metric];
  if (!baseDisplayConfig) {
    return undefined;
  }

  const fullDisplayConfig = getConfiguredMetricDisplayConfig(metric);
  const supportedGranularities = SUPPORTED_GRANULARITIES_BY_METRIC[metric] ?? [];
  const selectableGranularities = getSelectableGranularitiesForMetric(metric) ?? [];
  const supportedDimensions = RAQIV2MetricToSupportedDimensions[metric] ?? [];
  const supportsPeriodSummary = RAQIV2MetricToSupportsPeriodSummary[metric] ?? false;
  const allowedGranularitiesByStartDateCategory = GRANULARITY_OVERRIDES_BY_METRIC.get(metric);

  const specialNumberFormatting = fullDisplayConfig.specialNumberFormatting;
  const dataPointTransformerType =
    fullDisplayConfig.valueType === RAQIV2MetricValueType.Numeric
      ? fullDisplayConfig.dataPointTransformerType
      : undefined;
  const totalSeriesNameOverride =
    fullDisplayConfig.valueType === RAQIV2MetricValueType.Numeric
      ? fullDisplayConfig.totalSeriesNameOverride
      : undefined;
  const defaultTotalSummaryTypes =
    fullDisplayConfig.valueType === RAQIV2MetricValueType.Numeric &&
    fullDisplayConfig.defaultTotalSummaryTypes
      ? fullDisplayConfig.defaultTotalSummaryTypes
      : undefined;

  const resolved: MetricMetadata = {
    id: metric,
    apiMapping: resolveApiMapping(metric),
    resourceTypes: fullDisplayConfig.resourceTypes,
    valueType: fullDisplayConfig.valueType,
    unit: fullDisplayConfig.unit,
    decimalPrecision: fullDisplayConfig.decimalPrecision,
    isPositiveGood: fullDisplayConfig.isPositiveGood,
    localizedName: fullDisplayConfig.localizedName,
    localizedDescription: fullDisplayConfig.localizedDescription,
    retentionDurationDays: fullDisplayConfig.retentionDurationDays,
    supportedGranularities,
    selectableGranularities,
    ...(allowedGranularitiesByStartDateCategory ? { allowedGranularitiesByStartDateCategory } : {}),
    supportedDimensions,
    supportsPeriodSummary,
    isEligibleForAlerting: fullDisplayConfig.isEligibleForAlerting,
    suffix: fullDisplayConfig.suffix,
    noDataFallback: fullDisplayConfig.noDataFallback,
    fillMissingDatapoints: fullDisplayConfig.fillMissingDatapoints,
    rawQuotaConfig: fullDisplayConfig.quotaConfig,
    dataStatusLegend: fullDisplayConfig.dataStatusLegend,
    ...(specialNumberFormatting ? { specialNumberFormatting } : {}),
    ...(dataPointTransformerType ? { dataPointTransformerType } : {}),
    ...(totalSeriesNameOverride ? { totalSeriesNameOverride } : {}),
    ...(defaultTotalSummaryTypes ? { defaultTotalSummaryTypes } : {}),
  };

  metricMetadataCache.set(metric, resolved);
  return resolved;
};

/** Guard numeric renderers without narrowing the general-purpose catalog metadata API. */
export const resolveConfiguredNumericMetricMetadata = (metric: string): MetricMetadata => {
  if (!isConfiguredNumericUIMetric(metric)) {
    throw new Error(`Metric ${metric} is not a numeric metric`);
  }
  const metadata = resolveMetricMetadata(metric);
  if (!metadata) {
    throw new Error(`Unknown configured metric: ${metric}`);
  }
  return metadata;
};

type CodegenQuotaConfig = NonNullable<TRAQIV2MetricDisplayConfig['quotaConfig']>;

export const normalizeConfiguredQuotaConfig = <TKey = TranslationDescriptor>(
  codegenQuotaConfig: CodegenQuotaConfig | undefined,
  mapLabelKey: (label: TranslationDescriptor) => TKey | undefined,
): NormalizedQuotaConfig<ConfiguredNumericUIMetric, TKey> | undefined =>
  normalizeQuotaConfig({
    rawQuotaConfig: codegenQuotaConfig,
    isChartableMetric: isConfiguredNumericUIMetric,
    mapLabelKey,
  });

/** Resolve the metric's codegen quota into the discriminated union used by the chart pipeline. */
export const getConfiguredQuotaConfigForMetric = <TKey = TranslationDescriptor>(
  metric: TRAQIV2Metric,
  mapLabelKey: (label: TranslationDescriptor) => TKey | undefined,
): NormalizedQuotaConfig<ConfiguredNumericUIMetric, TKey> | undefined =>
  normalizeConfiguredQuotaConfig(RAQIV2MetricDisplayConfig[metric]?.quotaConfig, mapLabelKey);
