import {
  RAQIV2UIMetric,
  RAQIV2UIMetricToAPIConfig,
  RAQIV2UIMetricToSupportedMetricTypes,
  RAQIV2UIPseudoDimension,
  type RAQIV2AggregationType,
  type RAQIV2PercentileType,
  type TRAQIV2APIMetric,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
  type TRAQIV2UIMetricFanoutDimensionValues,
} from '@rbx/creator-hub-analytics-config';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

type MetricFanoutDimensionValue = RAQIV2AggregationType | RAQIV2PercentileType;

const areDimensionValuesEqual = (left: string, right: string): boolean => left === right;

export const getAPIMetricFromUIMetric = (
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

/**
 * Returns the generated fanout values supported by a UI metric. The shared
 * pseudo-dimension enum can offer more values than a specific UI metric (ELT,
 * for example, supports P50 and P90 but not AVG or P10).
 */
export const getSupportedMetricFanoutDimensionValues = (
  givenMetric: RAQIV2UIMetric,
): readonly MetricFanoutDimensionValue[] => {
  const supportedMetricTypes = RAQIV2UIMetricToSupportedMetricTypes[givenMetric];
  if ('percentileTypes' in supportedMetricTypes) {
    return supportedMetricTypes.percentileTypes;
  }
  return supportedMetricTypes.aggregationTypes;
};

export const isSupportedMetricFanoutDimensionValue = (
  supportedValues: readonly MetricFanoutDimensionValue[],
  value: string,
): boolean =>
  supportedValues.some((supportedValue) => areDimensionValuesEqual(supportedValue, value));

/**
 * Returns the values every supplied metric supports for a shared fanout
 * dimension. A metric that does not use the dimension is ignored; callers can
 * keep the catalog values when no metric contributes a constraint.
 */
export const getSupportedFilterDimensionOptions = (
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
    if (!isValidEnumValue(RAQIV2UIMetric, metric)) {
      return [];
    }
    const config = RAQIV2UIMetricToAPIConfig[metric];
    return config.dimension === filterDimension
      ? [getSupportedMetricFanoutDimensionValues(metric)]
      : [];
  });
  if (valuesByMetric.length === 0) {
    return undefined;
  }

  const [firstValues, ...remainingValues] = valuesByMetric;
  if (firstValues === undefined) {
    return undefined;
  }

  return remainingValues.reduce<MetricFanoutDimensionValue[]>(
    (supportedValues, values) =>
      supportedValues.filter((value) => isSupportedMetricFanoutDimensionValue(values, value)),
    [...firstValues],
  );
};

export const getAllAPIMetricsFromUIMetric = (givenMetric: RAQIV2UIMetric) => {
  const config = RAQIV2UIMetricToAPIConfig[givenMetric];
  const fanoutDimension = config.dimension;
  switch (fanoutDimension) {
    case RAQIV2UIPseudoDimension.PercentileType: {
      return Object.values(config.byPercentileType);
    }
    case RAQIV2UIPseudoDimension.AggregationType: {
      return Object.values(config.byAggregationType);
    }
    default: {
      const exhaustiveCheck: never = fanoutDimension;
      throw new Error(`Unhandled fanout dimension: ${String(exhaustiveCheck)}`);
    }
  }
};
