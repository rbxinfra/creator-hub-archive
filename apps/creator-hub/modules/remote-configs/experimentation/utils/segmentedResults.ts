import { RAQIV2Dimension, RAQIV2MetricResultType } from '@rbx/creator-analytics/configured';
import { AnalyticsDataStatus } from '@modules/clients/analytics';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { getRaqiSignificance } from './raqiConfidenceInterval';

/** One variant's result within one segment. */
export type SegmentVariantResult = {
  value: number;
  /**
   * Whether the variant's difference from the baseline is statistically significant in the
   * segment. Always false for the baseline, which has nothing to differ from.
   */
  isStatisticallySignificant: boolean;
  /** False when the segment has too few samples for the variant to be tested against the baseline. */
  hasSufficientSampleSize: boolean;
};

/**
 * Each variant's result (by variant label) within each segment (by segment value) from a
 * result-metric response broken down by `ExperimentVariant`, `MetricResultType` and the
 * `segmentDimension`.
 *
 * The value is the `Mean` row. A treatment's mean carries the significance decision of its
 * segment as the point's status (the same decision as the unsegmented results), so, unlike the
 * metric rows, segments don't need the results API for it. A treatment without a status is
 * not marked significant.
 *
 * `experimentMetricKey` is the `ExperimentMetricKey` breakdown value of a custom metric, and
 * undefined for metrics queried without that breakdown.
 */
export const getSegmentedResults = (
  response: RAQIV2QueryResponses | null | undefined,
  segmentDimension: RAQIV2Dimension,
  experimentMetricKey: string | undefined,
  baselineLabel: string,
): Map<string, Map<string, SegmentVariantResult>> => {
  const results = new Map<string, Map<string, SegmentVariantResult>>();
  response?.response?.values?.forEach(({ breakdownValue, dataPoints }) => {
    const dimensions = new Map(breakdownValue?.map(({ dimension, value }) => [dimension, value]));
    if (
      dimensions.get(RAQIV2Dimension.MetricResultType) !== RAQIV2MetricResultType.Mean ||
      (experimentMetricKey !== undefined &&
        dimensions.get(RAQIV2Dimension.ExperimentMetricKey) !== experimentMetricKey)
    ) {
      return;
    }
    const segmentValue = dimensions.get(segmentDimension);
    const variantLabel = dimensions.get(RAQIV2Dimension.ExperimentVariant);
    const point = dataPoints?.[0];
    const value = point?.value;
    if (!segmentValue || !variantLabel || value == null || !Number.isFinite(value)) {
      return;
    }

    // Significance comes from `getRaqiSignificance`, like the metric rows, so only an explicit
    // `Valid` counts: not a missing or `Invalid` status, which `normalizeDataStatus` would read
    // as valid. Too few samples is the one status only the raw status can tell apart.
    const status = point?.status;
    const isBaseline = variantLabel === baselineLabel;
    const variantResults = results.get(segmentValue) ?? new Map<string, SegmentVariantResult>();
    variantResults.set(variantLabel, {
      value,
      isStatisticallySignificant:
        !isBaseline &&
        getRaqiSignificance(response, experimentMetricKey, variantLabel, {
          dimension: segmentDimension,
          value: segmentValue,
        }) === true,
      hasSufficientSampleSize: isBaseline || status !== AnalyticsDataStatus.InsufficientSampleSize,
    });
    results.set(segmentValue, variantResults);
  });
  return results;
};
