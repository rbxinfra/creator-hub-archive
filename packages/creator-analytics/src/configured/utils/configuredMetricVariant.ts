import type { RAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import {
  RAQIV2DimensionDisplayConfig,
  RAQIV2UIMetricToAPIConfig,
  RAQIV2UIMetricToSupportedMetricTypes,
  RAQIV2UIPseudoDimension,
  RAQIV2UIPseudoDimensionType,
  type RAQIV2AggregationType,
  type RAQIV2PercentileType,
  type TRAQIV2APIMetric,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
  type TRAQIV2UIMetricFanoutDimensionValues,
  type TUIPseudoDimensionMetricFanoutConfig,
} from '@rbx/creator-hub-analytics-config';
import {
  getStrictestRetentionDaysFromMeta,
  isComparisonWithinRetentionDays,
  type CoreComparisonRangeSpec,
  type CoreComparisonRangeTimeSpec,
} from '../../core/utils/comparisonRange';
import {
  isMetricVariantFanout,
  type MetricVariant,
  type MetricVariantFanout,
  type MetricVariantKind,
} from '../../core/utils/metricVariant';
import {
  isConfiguredNumericUIMetric,
  isConfiguredRAQIV2Metric,
  isConfiguredRAQIV2OnlyUIMetric,
  resolveMetricMetadata,
} from '../resolvers/resolveMetricMetadata';

export type ConfiguredMetricVariant = MetricVariant<RAQIV2PercentileType, RAQIV2AggregationType>;

/**
 * Metric identity carried in page/filter context before a wire call that still
 * requires concrete API metric names (DimensionValues, MetricMetadata, ...).
 * Explore Mode may also place already-resolved API metrics here when fanout
 * selections matter.
 */
export type ConfiguredAnalyticsContextMetric = TRAQIV2UIMetric | TRAQIV2APIMetric;

const DEFAULT_FANOUT_DIMENSION_VALUES: TRAQIV2UIMetricFanoutDimensionValues = {
  percentile: null,
  aggregationType: null,
};

export type ConfiguredMetricFanoutDimensionInfo = {
  dimension: RAQIV2UIPseudoDimension;
  config: TUIPseudoDimensionMetricFanoutConfig<string>;
};

type MetricFanoutDimensionValue = RAQIV2AggregationType | RAQIV2PercentileType;

const KIND_TO_PSEUDO_DIMENSION: Record<MetricVariantKind, RAQIV2UIPseudoDimension> = {
  percentile: RAQIV2UIPseudoDimension.PercentileType,
  aggregation: RAQIV2UIPseudoDimension.AggregationType,
};

export const getConfiguredFanoutOwnedDimension = (
  metricVariant: MetricVariant | null | undefined,
): RAQIV2UIPseudoDimension | undefined =>
  isMetricVariantFanout(metricVariant) ? KIND_TO_PSEUDO_DIMENSION[metricVariant.kind] : undefined;

export const getConfiguredAPIMetricFromUIMetric = (
  givenMetric: RAQIV2UIMetric,
  dimensionValues: TRAQIV2UIMetricFanoutDimensionValues,
): TRAQIV2APIMetric => {
  const config = RAQIV2UIMetricToAPIConfig[givenMetric];
  const fanoutDimension = config.dimension;
  switch (fanoutDimension) {
    case RAQIV2UIPseudoDimension.PercentileType: {
      if (!dimensionValues.percentile) {
        return config.defaultMetric;
      }
      return config.byPercentileType[dimensionValues.percentile] ?? config.defaultMetric;
    }
    case RAQIV2UIPseudoDimension.AggregationType: {
      if (!dimensionValues.aggregationType) {
        return config.defaultMetric;
      }
      return config.byAggregationType[dimensionValues.aggregationType];
    }
    default: {
      const exhaustiveCheck: never = fanoutDimension;
      throw new Error(`Unhandled fanout dimension: ${String(exhaustiveCheck)}`);
    }
  }
};

export const getConfiguredSupportedMetricFanoutDimensionValues = (
  givenMetric: RAQIV2UIMetric,
): readonly MetricFanoutDimensionValue[] => {
  const supportedMetricTypes = RAQIV2UIMetricToSupportedMetricTypes[givenMetric];
  if ('percentileTypes' in supportedMetricTypes) {
    return supportedMetricTypes.percentileTypes;
  }
  return supportedMetricTypes.aggregationTypes;
};

const areDimensionValuesEqual = (left: string, right: string): boolean => left === right;

export const isConfiguredSupportedMetricFanoutDimensionValue = (
  supportedValues: readonly MetricFanoutDimensionValue[],
  value: string,
): boolean =>
  supportedValues.some((supportedValue) => areDimensionValuesEqual(supportedValue, value));

export const getConfiguredSupportedFilterDimensionOptions = (
  metrics: readonly TRAQIV2UIMetric[],
  filterDimension: TRAQIV2Dimension,
): MetricFanoutDimensionValue[] | undefined => {
  if (
    filterDimension !== RAQIV2UIPseudoDimension.PercentileType &&
    filterDimension !== RAQIV2UIPseudoDimension.AggregationType
  ) {
    return undefined;
  }

  const valuesByMetric = metrics.flatMap((metric) => {
    if (!isConfiguredRAQIV2OnlyUIMetric(metric)) {
      return [];
    }
    const config = RAQIV2UIMetricToAPIConfig[metric];
    return config.dimension === filterDimension
      ? [getConfiguredSupportedMetricFanoutDimensionValues(metric)]
      : [];
  });

  const [firstValues, ...remainingValues] = valuesByMetric;
  if (firstValues === undefined) {
    return undefined;
  }

  return remainingValues.reduce<MetricFanoutDimensionValue[]>(
    (supportedValues, values) =>
      supportedValues.filter((value) =>
        isConfiguredSupportedMetricFanoutDimensionValue(values, value),
      ),
    [...firstValues],
  );
};

/**
 * Resolves a context metric to the API metric name required by DimensionValues /
 * MetricMetadata until those endpoints accept UI metrics + pseudoDimensionValues
 * (DSA-5692 / follow-ons). Fanout UI metrics use the catalog default variant;
 * already-concrete API metrics and plain `RAQIV2Metric` values pass through.
 *
 * Callers that need a non-default fanout (Explore Mode chart context, alert
 * create payloads) must keep resolving with explicit pseudoDimensionValues.
 */
export const resolveConfiguredContextMetricToDefaultApiMetric = (
  metric: ConfiguredAnalyticsContextMetric,
): TRAQIV2APIMetric => {
  if (isConfiguredRAQIV2Metric(metric)) {
    return metric;
  }
  if (isConfiguredRAQIV2OnlyUIMetric(metric)) {
    return getConfiguredAPIMetricFromUIMetric(metric, DEFAULT_FANOUT_DIMENSION_VALUES);
  }
  return metric;
};

export const resolveConfiguredContextMetricsToDefaultApiMetrics = (
  metrics: readonly ConfiguredAnalyticsContextMetric[],
): TRAQIV2APIMetric[] => {
  const seen = new Set<TRAQIV2APIMetric>();
  const out: TRAQIV2APIMetric[] = [];
  metrics.forEach((metric) => {
    const apiMetric = resolveConfiguredContextMetricToDefaultApiMetric(metric);
    if (!seen.has(apiMetric)) {
      seen.add(apiMetric);
      out.push(apiMetric);
    }
  });
  return out;
};

export const getConfiguredMetricFanoutDimensionInfo = (
  metricVariant: MetricVariantFanout,
  metrics: readonly TRAQIV2UIMetric[],
): ConfiguredMetricFanoutDimensionInfo | undefined => {
  const dimension = KIND_TO_PSEUDO_DIMENSION[metricVariant.kind];
  const config = RAQIV2DimensionDisplayConfig[dimension].pseudoDimensionConfig;
  if (config.type !== RAQIV2UIPseudoDimensionType.MetricFanout) {
    return undefined;
  }
  const supportedValues = getConfiguredSupportedFilterDimensionOptions(metrics, dimension);
  if (supportedValues === undefined) {
    return { dimension, config };
  }

  const supportedDimensionValues = config.supportedDimensionValues.filter((value) =>
    isConfiguredSupportedMetricFanoutDimensionValue(supportedValues, value),
  );
  const totalSeries = supportedDimensionValues.includes(config.totalSeries)
    ? config.totalSeries
    : supportedDimensionValues[0];
  if (totalSeries === undefined) {
    return undefined;
  }

  return {
    dimension,
    config: {
      ...config,
      supportedDimensionValues,
      totalSeries,
    },
  };
};

export const supportedConfiguredMetricVariantForDimensions = (
  metricVariant: MetricVariant | null | undefined,
  dimensions: readonly TRAQIV2Dimension[],
): MetricVariantFanout | undefined => {
  if (!isMetricVariantFanout(metricVariant)) {
    return undefined;
  }
  return dimensions.includes(KIND_TO_PSEUDO_DIMENSION[metricVariant.kind])
    ? metricVariant
    : undefined;
};

export const configuredMetricVariantAllowedForFilterOnlyDimensions = (
  metricVariant: MetricVariant | null | undefined,
  filterOnlyDimensions: readonly TRAQIV2Dimension[],
): MetricVariantFanout | undefined => {
  if (!isMetricVariantFanout(metricVariant)) {
    return undefined;
  }
  const owned = KIND_TO_PSEUDO_DIMENSION[metricVariant.kind];
  if (owned === RAQIV2UIPseudoDimension.AggregationType) {
    return metricVariant;
  }
  return filterOnlyDimensions.includes(owned) ? undefined : metricVariant;
};

export const mergeConfiguredMetricVariantIntoBreakdown = (
  breakdown: readonly TRAQIV2Dimension[],
  metricVariant: MetricVariant | null | undefined,
): TRAQIV2Dimension[] => {
  if (!isMetricVariantFanout(metricVariant)) {
    return [...breakdown];
  }
  const dimension = KIND_TO_PSEUDO_DIMENSION[metricVariant.kind];
  if (breakdown.includes(dimension)) {
    return [...breakdown];
  }
  return [...breakdown, dimension];
};

export const getConfiguredStrictestRetentionDurationDays = (
  metrics: readonly TRAQIV2UIMetric[],
): number | undefined =>
  getStrictestRetentionDaysFromMeta(
    metrics
      .map((metric) => resolveMetricMetadata(metric))
      .filter((meta): meta is NonNullable<typeof meta> => meta !== undefined),
  );

export const isConfiguredComparisonWithinRetention = ({
  atomicMetrics,
  timeSpec,
  comparison,
  now,
}: {
  readonly atomicMetrics: readonly TRAQIV2UIMetric[];
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly comparison: CoreComparisonRangeSpec;
  readonly now?: Date;
}): boolean => {
  const numericMetrics = atomicMetrics.filter(isConfiguredNumericUIMetric);
  const minRetentionDays = getConfiguredStrictestRetentionDurationDays(numericMetrics);
  return isComparisonWithinRetentionDays({
    minRetentionDays,
    timeSpec,
    comparison,
    now,
  });
};
