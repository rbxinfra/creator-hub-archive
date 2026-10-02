import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import { MetricTemplateType } from '../types/MetricTemplateType';

/**
 * Which built-in goal metrics the experiment-creation "Goal metric" dropdown
 * offers, keyed by the selected metric set.
 *
 * The Default (and Custom, and no-selection) sets share the long-standing list.
 * The Ads set swaps in the ads metrics exposed by the analytics config's
 * `RAQIV2ExperimentationMetrics`. Keeping the lists here (rather than inline in
 * the form) lets the MDE card reuse `isAdsGoalMetric`.
 */

// Built-in goal metrics for the Default / Custom metric sets (and when no set is
// chosen).
export const ORDERED_DEFAULT_GOAL_METRICS = [
  ExperimentMetric.Day1Retention,
  ExperimentMetric.Day7Retention,
  ExperimentMetric.PlaytimePerUser,
  ExperimentMetric.AverageRevenuePerUser,
  ExperimentMetric.AverageRevenuePerPayingUser,
  ExperimentMetric.PayerConversionRate,
  ExperimentMetric.AverageSessionTime,
] as const;

// Goal metrics for the Ads metric set — the ads members of
// `RAQIV2ExperimentationMetrics`.
export const ORDERED_ADS_GOAL_METRICS = [
  ExperimentMetric.AdsPublisherReportingArpu,
  ExperimentMetric.AdsPublisherReportingVideo2DAdsPerDUV,
  ExperimentMetric.AdsPublisherReportingVideo2DReachRatio,
  ExperimentMetric.AdsPublisherReportingVideo2DImpressions,
  ExperimentMetric.AdsPublisherReportingVideo2DRevenueRobux,
] as const;

const ADS_GOAL_METRICS: ReadonlySet<ExperimentMetric> = new Set(ORDERED_ADS_GOAL_METRICS);

// Whether a goal metric belongs to the Ads metric set. Ads goals only persist
// through the newer `metricConfiguration` path, so callers (e.g. the MDE card)
// use this to skip legacy-only behavior.
export const isAdsGoalMetric = (metric: ExperimentMetric): boolean => ADS_GOAL_METRICS.has(metric);

// The built-in goal metrics selectable for the given metric set.
export const getSelectableGoalMetrics = (
  metricTemplateType: MetricTemplateType | null,
): readonly ExperimentMetric[] =>
  metricTemplateType === MetricTemplateType.Ads
    ? ORDERED_ADS_GOAL_METRICS
    : ORDERED_DEFAULT_GOAL_METRICS;
