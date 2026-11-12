import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type { ResultsMetric } from './resultsMetric';

/**
 * Key for the experiment's own sample size (the users each variant's results are
 * based on), alongside the results-metric keys (see `resultsMetricKey`).
 */
export const EXPERIMENT_SAMPLE_SIZE_KEY = 'experiment';

/**
 * Per-metric sample-size result metrics, which count the users a metric's own
 * result is based on (for example, only paying users for ARPPU). Both maps are
 * keyed by the result metric the results table queries for the metric: a metric
 * with no entry has no sample size to show.
 */
const BUILT_IN_SAMPLE_SIZE_METRIC: Partial<Record<ExperimentMetric, RAQIV2Metric>> = {
  [ExperimentMetric.PlaytimePerUser]: RAQIV2Metric.ExperimentMetricPlaytimePerUserSampleSize,
  [ExperimentMetric.Day1Retention]: RAQIV2Metric.ExperimentMetricDay1RetentionSampleSize,
  [ExperimentMetric.Day7Retention]: RAQIV2Metric.ExperimentMetricDay7RetentionSampleSize,
  [ExperimentMetric.PayerConversionRate]:
    RAQIV2Metric.ExperimentMetricPayerConversionRateSampleSize,
  [ExperimentMetric.AverageRevenuePerUser]:
    RAQIV2Metric.ExperimentMetricAverageRevenuePerUserSampleSize,
  [ExperimentMetric.AverageRevenuePerPayingUser]:
    RAQIV2Metric.ExperimentMetricAverageRevenuePerPayingUserSampleSize,
  [ExperimentMetric.AverageSessionTime]: RAQIV2Metric.ExperimentMetricAverageSessionTimeSampleSize,
  [ExperimentMetric.AdsPublisherReportingArpu]: RAQIV2Metric.ExperimentMetricAdsArpuSampleSize,
  [ExperimentMetric.AdsPublisherReportingVideo2DAdsPerDUV]:
    RAQIV2Metric.ExperimentMetricAdsFrequencySampleSize,
  [ExperimentMetric.AdsPublisherReportingVideo2DReachRatio]:
    RAQIV2Metric.ExperimentMetricAdsOptInRateSampleSize,
  [ExperimentMetric.AdsPublisherReportingVideo2DImpressions]:
    RAQIV2Metric.ExperimentMetricAdsImpressionsSampleSize,
  [ExperimentMetric.AdsPublisherReportingVideo2DRevenueRobux]:
    RAQIV2Metric.ExperimentMetricAdsEarningsSampleSize,
};

// A custom metric is queried through the result metric of its calculation (see
// `customMetricCalculationToRAQIV2Metric`); this maps that metric to its counterpart.
const CUSTOM_SAMPLE_SIZE_METRIC_BY_RESULT_METRIC: Partial<Record<string, RAQIV2Metric>> = {
  [RAQIV2Metric.ExperimentMetricAverageCustomValue]:
    RAQIV2Metric.ExperimentMetricAverageCustomValueSampleSize,
  [RAQIV2Metric.ExperimentMetricAverageCustomValueAllUsers]:
    RAQIV2Metric.ExperimentMetricAverageCustomValueAllUsersSampleSize,
  [RAQIV2Metric.ExperimentMetricCustomPenetration]:
    RAQIV2Metric.ExperimentMetricCustomPenetrationSampleSize,
  [RAQIV2Metric.ExperimentMetricAverageNetCurrencyDelta]:
    RAQIV2Metric.ExperimentMetricAverageNetCurrencyDeltaSampleSize,
  [RAQIV2Metric.ExperimentMetricAverageCurrencySourceDelta]:
    RAQIV2Metric.ExperimentMetricAverageCurrencySourceDeltaSampleSize,
  [RAQIV2Metric.ExperimentMetricAverageCurrencySinkDelta]:
    RAQIV2Metric.ExperimentMetricAverageCurrencySinkDeltaSampleSize,
  [RAQIV2Metric.ExperimentMetricPerUserFunnelConversion]:
    RAQIV2Metric.ExperimentMetricPerUserFunnelConversionSampleSize,
  [RAQIV2Metric.ExperimentMetricPerSessionFunnelConversion]:
    RAQIV2Metric.ExperimentMetricPerSessionFunnelConversionSampleSize,
};

/** The sample-size metric for a results metric, or undefined when it has none. */
export const resultsMetricSampleSizeMetric = (metric: ResultsMetric): RAQIV2Metric | undefined =>
  metric.type === 'builtIn'
    ? BUILT_IN_SAMPLE_SIZE_METRIC[metric.metric]
    : CUSTOM_SAMPLE_SIZE_METRIC_BY_RESULT_METRIC[metric.raqiMetric];

/** Whether a metric's sample size counts only paying users rather than all enrolled users. */
export const isPayingUsersSampleSize = (metric: ResultsMetric): boolean =>
  metric.type === 'builtIn' && metric.metric === ExperimentMetric.AverageRevenuePerPayingUser;

const isSampleSizeCount = (value: number | undefined): value is number =>
  value !== undefined && Number.isFinite(value) && value >= 0;

/**
 * The sample size of each variant (by variant label) from a sample-size response
 * broken down by `ExperimentVariant`. That is the experiment's own response, or a
 * metric's, which counts only the users that metric's result is based on. A
 * custom metric's response is also broken down by `ExperimentMetricKey`:
 * `experimentMetricKey` picks that metric's rows; leave it undefined otherwise.
 */
export const parseVariantSampleSizes = (
  response: RAQIV2QueryResponses | null | undefined,
  experimentMetricKey?: string,
): Map<string, number> => {
  const sampleSizes = new Map<string, number>();
  response?.response?.values?.forEach(({ breakdownValue, dataPoints }) => {
    if (
      experimentMetricKey !== undefined &&
      !breakdownValue?.some(
        ({ dimension, value }) =>
          dimension === RAQIV2Dimension.ExperimentMetricKey && value === experimentMetricKey,
      )
    ) {
      return;
    }
    const label = breakdownValue?.find(
      ({ dimension }) => dimension === RAQIV2Dimension.ExperimentVariant,
    )?.value;
    const count = dataPoints?.[0]?.value;
    if (label !== undefined && isSampleSizeCount(count)) {
      sampleSizes.set(label, count);
    }
  });
  return sampleSizes;
};

/**
 * The sample size of each variant (by variant label) within each segment (by segment value)
 * from a metric's sample-size response broken down by `ExperimentVariant` and the
 * `segmentDimension`. As in {@link parseVariantSampleSizes}, `experimentMetricKey` picks a
 * custom metric's rows; leave it undefined otherwise.
 */
export const parseSegmentedVariantSampleSizes = (
  response: RAQIV2QueryResponses | null | undefined,
  segmentDimension: RAQIV2Dimension,
  experimentMetricKey?: string,
): Map<string, Map<string, number>> => {
  const sampleSizes = new Map<string, Map<string, number>>();
  response?.response?.values?.forEach(({ breakdownValue, dataPoints }) => {
    const dimensions = new Map(breakdownValue?.map(({ dimension, value }) => [dimension, value]));
    if (
      experimentMetricKey !== undefined &&
      dimensions.get(RAQIV2Dimension.ExperimentMetricKey) !== experimentMetricKey
    ) {
      return;
    }
    const segmentValue = dimensions.get(segmentDimension);
    const label = dimensions.get(RAQIV2Dimension.ExperimentVariant);
    const count = dataPoints?.[0]?.value;
    if (segmentValue === undefined || label === undefined || !isSampleSizeCount(count)) {
      return;
    }
    const variantSizes = sampleSizes.get(segmentValue) ?? new Map<string, number>();
    variantSizes.set(label, count);
    sampleSizes.set(segmentValue, variantSizes);
  });
  return sampleSizes;
};

/** The total across variants of per-variant sample sizes, or undefined when there are none. */
export const totalSampleSize = (variantSampleSizes: Map<string, number>): number | undefined =>
  variantSampleSizes.size === 0
    ? undefined
    : Array.from(variantSampleSizes.values()).reduce((total, count) => total + count, 0);

/** Formats a sample size as a whole number in the user's locale (for example "26,510"). */
export const formatSampleSize = (
  count: number,
  translationDependencies: Parameters<typeof formatNumberWithSpec>[2],
) =>
  formatNumberWithSpec(
    count,
    { abbreviate: false, numberFormatOptions: { maximumFractionDigits: 0 } },
    translationDependencies,
  );
