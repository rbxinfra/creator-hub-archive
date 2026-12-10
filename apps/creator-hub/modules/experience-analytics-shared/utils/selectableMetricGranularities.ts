import {
  getSelectableGranularitiesForMetric as configuredGetSelectableGranularitiesForMetric,
  isGranularitySelectableForMetric as configuredIsGranularitySelectableForMetric,
} from '@rbx/creator-analytics/configured';
import type { RAQIV2MetricGranularity, TRAQIV2Metric } from '@rbx/creator-hub-analytics-config';

export const getSelectableGranularitiesForMetric = (
  metric: TRAQIV2Metric,
): readonly RAQIV2MetricGranularity[] | undefined =>
  configuredGetSelectableGranularitiesForMetric(metric);

export const isGranularitySelectableForMetric = (
  metric: TRAQIV2Metric,
  granularity: RAQIV2MetricGranularity,
): boolean => configuredIsGranularitySelectableForMetric(metric, granularity);
