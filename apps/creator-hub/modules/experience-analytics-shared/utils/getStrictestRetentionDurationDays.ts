import { RAQIV2MetricDisplayConfig, type TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';

/**
 * Returns the shortest `retentionDurationDays` among the given metrics
 * (strictest data-retention bound). Returns undefined when `metrics` is empty.
 */
const getStrictestRetentionDurationDays = (
  metrics: readonly TRAQIV2UIMetric[],
): number | undefined => {
  const [firstMetric, ...otherMetrics] = metrics;
  if (!firstMetric) {
    return undefined;
  }

  return otherMetrics.reduce(
    (strictestRetentionDays, metric) =>
      Math.min(strictestRetentionDays, RAQIV2MetricDisplayConfig[metric].retentionDurationDays),
    RAQIV2MetricDisplayConfig[firstMetric].retentionDurationDays,
  );
};

export default getStrictestRetentionDurationDays;
