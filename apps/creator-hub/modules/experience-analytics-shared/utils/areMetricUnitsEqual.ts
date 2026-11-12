import type { TRAQIV2NumericUIMetric } from '../constants/AnalyticsMetricDisplayConfig';
import getAnalyticsMetricDisplayConfig from '../constants/AnalyticsMetricDisplayConfig';

/** Whether every metric is displayed in the same unit, including frontend unit overrides. */
const areMetricUnitsEqual = (metrics: readonly TRAQIV2NumericUIMetric[]): boolean => {
  const [firstMetric, ...otherMetrics] = metrics;
  if (firstMetric === undefined) {
    return true;
  }
  const { unit } = getAnalyticsMetricDisplayConfig(firstMetric);
  return otherMetrics.every((metric) => getAnalyticsMetricDisplayConfig(metric).unit === unit);
};

export default areMetricUnitsEqual;
