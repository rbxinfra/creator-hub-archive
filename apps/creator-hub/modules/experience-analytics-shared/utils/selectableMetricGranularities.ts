import {
  RAQIV2Metric,
  RAQIV2MetricGranularity,
  RAQIV2MetricToSupportedGranularities,
  type TRAQIV2Metric,
} from '@rbx/creator-hub-analytics-config';

/**
 * Metrics that support `None` granularity only so Creator Hub can request the
 * backend period summary. The single `None` value for forward retention is the
 * weighted average SUM(returned) / SUM(new) over the range. It belongs in the
 * chart summary and comparison chip, not in a "Cumulative" option that
 * suggests a running total.
 */
const PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS: ReadonlySet<TRAQIV2Metric> = new Set([
  RAQIV2Metric.ForwardD1Retention,
  RAQIV2Metric.ForwardD7Retention,
  RAQIV2Metric.ForwardD30Retention,
]);

const supportedGranularitiesByMetric: Partial<
  Record<TRAQIV2Metric, readonly RAQIV2MetricGranularity[]>
> = RAQIV2MetricToSupportedGranularities;

/**
 * Granularities a user may pick for a metric in charts, Explore, summary cards,
 * and dashboard tiles. This is the generated backend contract minus `None` for
 * metrics whose `None` support exists only for period summaries.
 *
 * Use `RAQIV2MetricToSupportedGranularities` directly for backend capability
 * checks, such as deciding whether to request a period summary or validating a
 * request.
 *
 * Returns `undefined` when the metric is missing from the generated map, so
 * callers keep their existing handling for missing entries.
 */
export const getSelectableGranularitiesForMetric = (
  metric: TRAQIV2Metric,
): readonly RAQIV2MetricGranularity[] | undefined => {
  const supported = supportedGranularitiesByMetric[metric];
  if (!supported || !PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS.has(metric)) {
    return supported;
  }
  return supported.filter((granularity) => granularity !== RAQIV2MetricGranularity.None);
};

export const isGranularitySelectableForMetric = (
  metric: TRAQIV2Metric,
  granularity: RAQIV2MetricGranularity,
): boolean => getSelectableGranularitiesForMetric(metric)?.includes(granularity) ?? false;
