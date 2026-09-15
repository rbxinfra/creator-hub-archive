import type {
  TRAQIV2APIMetric,
  TRAQIV2UIMetricFanoutDimensionValues,
} from '@rbx/creator-hub-analytics-config';
import { RAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { isNumericUIMetric } from '../constants/AnalyticsMetricDisplayConfig';
import {
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
  isCustomEventsAtomicMetricLike,
  type AtomicMetricLike,
  type MetricLike,
} from '../types/ComputedMetric';
import { getAPIMetricFromUIMetric } from './getAPIMetricFromUIMetric';

export type GetApiMetricsForMetricLikeOptions = {
  readonly fallbackPseudoDimensionValues: TRAQIV2UIMetricFanoutDimensionValues;
  readonly allowedSourceMetrics?: readonly string[];
};

const getSourcePseudoDimensionValues = (
  sourceMetric: AtomicMetricLike,
  fallbackPseudoDimensionValues: TRAQIV2UIMetricFanoutDimensionValues,
): TRAQIV2UIMetricFanoutDimensionValues =>
  isCustomEventsAtomicMetricLike(sourceMetric)
    ? {
        aggregationType:
          sourceMetric.aggregationType ?? fallbackPseudoDimensionValues.aggregationType ?? null,
        percentile: fallbackPseudoDimensionValues.percentile ?? null,
      }
    : fallbackPseudoDimensionValues;

const getAtomicMetricApiMetric = (
  metricLike: AtomicMetricLike,
  pseudoDimensionValues: TRAQIV2UIMetricFanoutDimensionValues,
): TRAQIV2APIMetric | null => {
  const sourceMetric = getUIMetricFromAtomicMetricLike(metricLike);
  if (!isValidEnumValue(RAQIV2UIMetric, sourceMetric)) {
    return sourceMetric;
  }
  if (!isNumericUIMetric(sourceMetric)) {
    return null;
  }
  return getAPIMetricFromUIMetric(sourceMetric, pseudoDimensionValues);
};

export default function getApiMetricsForMetricLike(
  metricLike: MetricLike | null,
  { fallbackPseudoDimensionValues, allowedSourceMetrics }: GetApiMetricsForMetricLikeOptions,
): TRAQIV2APIMetric[] {
  if (!metricLike) {
    return [];
  }

  const allowedSourceMetricSet = allowedSourceMetrics ? new Set(allowedSourceMetrics) : undefined;
  const seen = new Set<TRAQIV2APIMetric>();
  const apiMetrics: TRAQIV2APIMetric[] = [];
  const addMetric = (
    sourceMetric: AtomicMetricLike,
    pseudoDimensionValues: TRAQIV2UIMetricFanoutDimensionValues,
  ) => {
    const uiMetric = getUIMetricFromAtomicMetricLike(sourceMetric);
    if (
      (isValidEnumValue(RAQIV2UIMetric, uiMetric) && !isNumericUIMetric(uiMetric)) ||
      (allowedSourceMetricSet && !allowedSourceMetricSet.has(uiMetric))
    ) {
      return;
    }
    const apiMetric = getAtomicMetricApiMetric(sourceMetric, pseudoDimensionValues);
    if (apiMetric !== null && !seen.has(apiMetric)) {
      seen.add(apiMetric);
      apiMetrics.push(apiMetric);
    }
  };

  if (isComputedMetric(metricLike)) {
    metricLike.sources.forEach((source) => {
      addMetric(
        source.metric,
        isCustomEventsAtomicMetricLike(source.metric)
          ? {
              aggregationType:
                source.metric.aggregationType ??
                source.pseudoDimensionValues?.aggregationType ??
                fallbackPseudoDimensionValues.aggregationType ??
                null,
              percentile:
                source.pseudoDimensionValues?.percentile ??
                fallbackPseudoDimensionValues.percentile ??
                null,
            }
          : (source.pseudoDimensionValues ?? fallbackPseudoDimensionValues),
      );
    });
    return apiMetrics;
  }

  addMetric(metricLike, getSourcePseudoDimensionValues(metricLike, fallbackPseudoDimensionValues));
  return apiMetrics;
}
