import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';

/**
 * Built-in goal metrics for the experiment-creation "Goal metric" dropdown.
 *
 * The Default (and Custom, and no-selection) sets share the long-standing list.
 * The Ads set has no picker: every Ads experiment is sent with the single fixed
 * {@link ADS_GOAL_METRIC}. Keeping the lists here (rather than inline in the
 * form) lets the MDE card reuse `isAdsGoalMetric`.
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

// The ads members of `RAQIV2ExperimentationMetrics`. Ads experiments created
// while the ads goal was still pickable may carry any of these as their goal.
export const ORDERED_ADS_GOAL_METRICS = [
  ExperimentMetric.AdsPublisherReportingArpu,
  ExperimentMetric.AdsPublisherReportingVideo2DAdsPerDUV,
  ExperimentMetric.AdsPublisherReportingVideo2DReachRatio,
  ExperimentMetric.AdsPublisherReportingVideo2DImpressions,
  ExperimentMetric.AdsPublisherReportingVideo2DRevenueRobux,
] as const;

const ADS_GOAL_METRICS: ReadonlySet<ExperimentMetric> = new Set(ORDERED_ADS_GOAL_METRICS);

// The goal metric every Ads experiment is sent with. The backend's single Ads
// template is keyed on (METRIC_TEMPLATE_TYPE_ADS, impressions) and composes the
// rest of the scorecard itself, so any other ads goal fails template resolution.
export const ADS_GOAL_METRIC = ExperimentMetric.AdsPublisherReportingVideo2DImpressions;

// Whether a goal metric belongs to the Ads metric set. Ads goals only persist
// through the newer `metricConfiguration` path, so callers (e.g. the MDE card)
// use this to skip legacy-only behavior.
export const isAdsGoalMetric = (metric: ExperimentMetric): boolean => ADS_GOAL_METRICS.has(metric);
