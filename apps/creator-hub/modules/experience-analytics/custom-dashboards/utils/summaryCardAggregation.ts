import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import { isGranularitySelectableForMetric } from '@modules/experience-analytics-shared/utils/selectableMetricGranularities';
import { CustomDashboardSummaryCardAggregation, type SummaryCardAggregation } from '../types';

export const SUMMARY_CARD_TIME_SERIES_GRANULARITY = RAQIV2MetricGranularity.OneDay;

function getSummaryCardAggregationGranularity(
  aggregation: SummaryCardAggregation,
): RAQIV2MetricGranularity {
  return aggregation === CustomDashboardSummaryCardAggregation.Cumulative
    ? RAQIV2MetricGranularity.None
    : SUMMARY_CARD_TIME_SERIES_GRANULARITY;
}

export function isSummaryCardAggregationSupported(
  metric: TRAQIV2UIMetric,
  aggregation: SummaryCardAggregation,
): boolean {
  return isGranularitySelectableForMetric(
    metric,
    getSummaryCardAggregationGranularity(aggregation),
  );
}

export function resolveSupportedSummaryCardAggregation(
  metric: TRAQIV2UIMetric,
  aggregation: SummaryCardAggregation,
): SummaryCardAggregation | null {
  if (isSummaryCardAggregationSupported(metric, aggregation)) {
    return aggregation;
  }
  if (
    isSummaryCardAggregationSupported(
      metric,
      CustomDashboardSummaryCardAggregation.AverageOverTimePeriod,
    )
  ) {
    return CustomDashboardSummaryCardAggregation.AverageOverTimePeriod;
  }
  if (isSummaryCardAggregationSupported(metric, CustomDashboardSummaryCardAggregation.Cumulative)) {
    return CustomDashboardSummaryCardAggregation.Cumulative;
  }
  return null;
}
