import { RAQIV2Metric, RAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import {
  getAllChartConfiguratorMetrics,
  getChartConfiguratorExcludedMetrics,
  isChartConfiguratorMetric,
  type TChartConfiguratorMetrics,
} from './chartConfiguratorMetricsConfig';
import { precomputedL7Metrics } from './l7MetricMapping';

const getEnabledChartConfiguratorMetrics = ({
  isBadgeServiceAnalyticsEnabled,
  isExperienceLaunchTimeChartEnabled,
  isRotraceMetricEnabled,
  isTelemetryMigrationEnabled,
}: {
  isBadgeServiceAnalyticsEnabled: boolean;
  isExperienceLaunchTimeChartEnabled: boolean;
  isRotraceMetricEnabled: boolean;
  isTelemetryMigrationEnabled: boolean;
}): readonly TChartConfiguratorMetrics[] => {
  const disabledMetrics = [
    // Custom events are excluded from the ordinary metric picker, but remain eligible
    // for dedicated event controls and Explore links. The picker filters them separately.
    ...getChartConfiguratorExcludedMetrics().filter(
      (metric) => metric !== RAQIV2UIMetric.CustomEventsV2,
    ),
    ...(!isExperienceLaunchTimeChartEnabled ? [RAQIV2UIMetric.ExperienceLaunchTime] : []),
    ...(!isRotraceMetricEnabled ? [RAQIV2Metric.RotraceTotalCalls] : []),
    ...(!isBadgeServiceAnalyticsEnabled ? [RAQIV2Metric.BadgeServiceRequests] : []),
    ...(!isTelemetryMigrationEnabled
      ? [
          RAQIV2Metric.ClientCrashCountMigration,
          RAQIV2Metric.ClientCrashRate15mMigration,
          RAQIV2UIMetric.SessionDurationSecondsMigration,
        ]
      : []),
    RAQIV2Metric.QualifiedEndToEndCVR,
    RAQIV2Metric.RFYQualifiedPTR,
  ].filter(isChartConfiguratorMetric);

  return getAllChartConfiguratorMetrics().filter(
    (metricOption) =>
      !disabledMetrics.includes(metricOption) && !precomputedL7Metrics.has(metricOption),
  );
};

export default getEnabledChartConfiguratorMetrics;
