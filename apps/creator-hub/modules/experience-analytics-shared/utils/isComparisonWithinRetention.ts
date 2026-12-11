import {
  isConfiguredComparisonWithinRetention,
  type TRAQIV2UIMetric,
} from '@rbx/creator-analytics/configured';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import { getAtomicMetricsFromMetricLike, type MetricLike } from '../types/ComputedMetric';
import type { ComparisonRangeSpec } from './getComparisonRange';

const isComparisonWithinRetention = (
  metric: MetricLike<TRAQIV2UIMetric>,
  timeSpec: TExplicitTimeRangeSpec,
  comparison: ComparisonRangeSpec,
): boolean =>
  isConfiguredComparisonWithinRetention({
    atomicMetrics: getAtomicMetricsFromMetricLike(metric),
    timeSpec,
    comparison,
  });

export default isComparisonWithinRetention;
