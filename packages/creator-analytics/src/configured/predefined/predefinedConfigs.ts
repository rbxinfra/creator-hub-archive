import {
  RAQIV2BenchmarkDatasetKey,
  RAQIV2BenchmarkDatasetKeyToVariant,
  RAQIV2BenchmarkVariantId,
  RAQIV2BenchmarkVariantsByMetric,
  RAQIV2Dimension,
  RAQIV2UIPseudoDimension,
  type RAQIV2Metric,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import {
  isConfiguredNumericUIMetric,
  isConfiguredRAQIV2Metric,
  type ConfiguredNumericUIMetric,
} from '../resolvers/resolveMetricMetadata';

export const CONFIGURED_DURATION_BUCKET_DIMENSIONS = [
  RAQIV2Dimension.SessionTimeBucket,
  RAQIV2Dimension.ServerAgeBucket,
  RAQIV2Dimension.CohortDay,
] as const;

export const CONFIGURED_COMPARISON_COMPATIBLE_DURATION_BUCKET_DIMENSIONS = [
  RAQIV2Dimension.SessionTimeBucket,
  RAQIV2Dimension.CohortDay,
] as const;

export const CONFIGURED_EXPERIMENT_DIMENSIONS = [
  RAQIV2Dimension.Experiment,
  RAQIV2Dimension.ExperimentVariant,
  RAQIV2Dimension.ExperimentMetric,
] as const;

export const CONFIGURED_USER_SEGMENTATION_DIMENSIONS = [
  RAQIV2Dimension.UserSegmentationAccountAge,
  RAQIV2Dimension.UserSegmentationPayerStatus,
  RAQIV2Dimension.UserSegmentationPlatformSpenderStatus,
  RAQIV2Dimension.UserSegmentationActivationStatus,
  RAQIV2Dimension.UserSegmentationEngagementLevel,
  RAQIV2Dimension.UserSegmentationPlatformActivationStatus,
] as const;

export const CONFIGURED_ENGAGEMENT_DIMENSIONS: readonly TRAQIV2Dimension[] = [
  RAQIV2Dimension.AgeGroupV2,
  RAQIV2Dimension.Platform,
  RAQIV2Dimension.OperatingSystem,
  RAQIV2Dimension.Gender,
  RAQIV2Dimension.FirstPlayAcquisitionSource,
  RAQIV2Dimension.IsNewUser,
  RAQIV2UIPseudoDimension.TopCountries,
  RAQIV2UIPseudoDimension.TopLocales,
  ...CONFIGURED_USER_SEGMENTATION_DIMENSIONS,
  RAQIV2Dimension.UserO18Eligibility,
] as const;

const ALL_BENCHMARK_DATASET_KEYS: ReadonlySet<string> = new Set(
  Object.values(RAQIV2BenchmarkDatasetKey),
);

const isBenchmarkDatasetKey = (value: string): value is RAQIV2BenchmarkDatasetKey =>
  ALL_BENCHMARK_DATASET_KEYS.has(value);

export const isConfiguredPrecomputedL7Metric = (
  metric: string,
): metric is RAQIV2BenchmarkDatasetKey =>
  isBenchmarkDatasetKey(metric) &&
  RAQIV2BenchmarkDatasetKeyToVariant[metric]?.variantId === RAQIV2BenchmarkVariantId.L7Average;

export const configuredReverseL7SmoothingMetricMap: Partial<
  Record<RAQIV2BenchmarkDatasetKey, ConfiguredNumericUIMetric>
> = Object.entries(RAQIV2BenchmarkDatasetKeyToVariant).reduce<
  Partial<Record<RAQIV2BenchmarkDatasetKey, ConfiguredNumericUIMetric>>
>((metricMap, [leftoverName, mapping]) => {
  if (
    !isConfiguredPrecomputedL7Metric(leftoverName) ||
    !isConfiguredNumericUIMetric(mapping.metric)
  ) {
    return metricMap;
  }
  metricMap[leftoverName] = mapping.metric;
  return metricMap;
}, {});

export const configuredPrecomputedL7Metrics: ReadonlySet<string> = new Set(
  Object.keys(RAQIV2BenchmarkDatasetKeyToVariant).filter(isConfiguredPrecomputedL7Metric),
);

export const getConfiguredBenchmarkVariantByDatasetKey = (
  datasetKey: RAQIV2BenchmarkDatasetKey,
): { metric: RAQIV2Metric; variantId: RAQIV2BenchmarkVariantId } | undefined =>
  RAQIV2BenchmarkDatasetKeyToVariant[datasetKey];

export const getConfiguredBaseMetricFromL7 = (metric: string): ConfiguredNumericUIMetric | null => {
  if (!isConfiguredPrecomputedL7Metric(metric)) {
    return null;
  }
  return configuredReverseL7SmoothingMetricMap[metric] ?? null;
};

export const getConfiguredPrecomputedL7MetricFromBase = (
  metric: string,
): RAQIV2BenchmarkDatasetKey | null => {
  if (!isConfiguredRAQIV2Metric(metric)) {
    return null;
  }
  const leftoverName =
    RAQIV2BenchmarkVariantsByMetric[metric]?.[RAQIV2BenchmarkVariantId.L7Average]?.datasetKey;
  return leftoverName && isConfiguredPrecomputedL7Metric(leftoverName) ? leftoverName : null;
};
