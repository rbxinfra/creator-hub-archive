import type { TRAQIV2UIMetric } from '@rbx/creator-analytics/configured';

const computeRAQIV2LoggingMetricOverride = (metric: TRAQIV2UIMetric, override?: string): string => {
  return override || metric;
};
export default computeRAQIV2LoggingMetricOverride;
