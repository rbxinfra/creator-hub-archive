import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { isNumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { ResultsMetric } from './resultsMetric';
import { builtInRaqiResultsMetric } from './resultsMetric';

const V2Suffix = 'V2';

/**
 * The name of a result metric's lift sibling: the result metric's name, with `Lift` in place of
 * a `V2` suffix. For example `ExperimentMetricDay1RetentionV2` is lifted by
 * `ExperimentMetricDay1RetentionLift`, and `ExperimentMetricAverageCustomValue` by
 * `ExperimentMetricAverageCustomValueLift`.
 */
export const toLiftMetricName = (resultMetric: string): string =>
  `${resultMetric.endsWith(V2Suffix) ? resultMetric.slice(0, -V2Suffix.length) : resultMetric}Lift`;

/**
 * The lift metric for a results metric, or undefined when it has none. A lift metric returns
 * each treatment's lift over the control (the difference divided by the absolute control mean)
 * with relative confidence bounds, and a significance status on every point. Lift siblings exist
 * for the V2 built-in result metrics, the ads result metrics and the custom calculations, and are
 * named after them (developer-analytics#4148). The codegen doesn't emit the links yet, so the name
 * is derived and checked against the metric catalog.
 */
export const resultsMetricLiftMetric = (
  metric: ResultsMetric,
): TRAQIV2NumericUIMetric | undefined => {
  // A lift is always read from CES, whatever `isExperimentMetricsV2Enabled` says, so built-ins
  // resolve through their V2 result metric.
  const resultMetric =
    metric.type === 'custom' ? metric.raqiMetric : builtInRaqiResultsMetric(metric.metric, true);
  if (resultMetric === undefined) {
    return undefined;
  }
  const liftMetric = toLiftMetricName(resultMetric);
  return isNumericUIMetric(liftMetric) ? liftMetric : undefined;
};
