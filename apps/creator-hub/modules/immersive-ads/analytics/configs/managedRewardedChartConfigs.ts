import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import type { ConstantBandConfig } from '@modules/experience-analytics-shared/types/RAQIV2ChartConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { baseSplineChartConfigWithAverageSummary } from './baseConfigs';
import configConstants from './configConstants';

/**
 * Bounds for the shaded benchmark band on the CTR chart, as fractions of 1.
 *
 * The metric is declared `Percentage01`, so these are fractions: 0.01/0.05 is
 * 1%–5%. Passing 1/5 would draw the band at 100%–500%.
 */
export type CtrBenchmarkBounds = { low: number; high: number };

// The band is a product judgement about where a healthy Play with Reward
// placement lands, not a measured statistic, so the bounds come from the
// `managedRewardedCtrBenchmark{Low,High}` flags and can be retuned without an
// app deploy. These defaults mirror the flags' own `defaultValue` and are what
// renders before the flags resolve.
export const defaultCtrBenchmarkBounds: CtrBenchmarkBounds = { low: 0.01, high: 0.05 };

// Deliberately not `ChartOverlay.benchmark()`: that overlay renders percentiles
// the analytics-benchmark service computes per universe, it publishes none for
// this metric, and there is no way to hand it two constants.
//
// The copy lives here rather than in the shared band code because the
// translation sync check statically reads all three arguments off the
// `tPendingTranslation` call: the English text and the translator description
// must be string literals, and the key must be an inline `translationKey(...)`.
// Hoisting any of them into `configConstants` fails the check as an
// unresolvable variable reference.
const ctrBenchmarkBandCopy = {
  label: ({ tPendingTranslation }) =>
    tPendingTranslation(
      'Benchmark',
      'Legend label for the shaded expected-CTR band',
      translationKey('Label.CtrBenchmarkRange', TranslationNamespace.ImmersiveAdsAnalytics),
    ),
  tooltip: ({ tPendingTranslation }, { bottom, top }) =>
    tPendingTranslation(
      'Expected range: {bottom} to {top}',
      'Tooltip for the band; {bottom}/{top} are formatted percentages',
      translationKey('Tooltip.CtrBenchmarkRange', TranslationNamespace.ImmersiveAdsAnalytics),
      { bottom, top },
    ),
} as const satisfies Omit<ConstantBandConfig, 'low' | 'high'>;

// Full-width CTR chart — impressions / fills, the definition of CTR for Play
// with Reward. Without the reward item section this is the tab's only CTR
// surface; the summary row carries no CTR card, so the chart's own average is
// where the aggregate number lives. With the section, the CTR card in the
// summary row replaces this chart (see `makeManagedRewardedPageLayout`).
//
// Play with Reward scoping is not an override here: it is a page-level filter on
// placement id, applied in `AnalyticsPageContentV2`. See
// `usePlayWithRewardPlacementIds` for why it cannot be a placement type filter.
const makeManagedRewardedCtrChartConfig = (benchmark: CtrBenchmarkBounds) =>
  ({
    ...baseSplineChartConfigWithAverageSummary,
    titleKey: configConstants.ClickThroughRateTitleKey,
    definitionTooltipKey: configConstants.ClickThroughRateDescriptionKey,
    metric: RAQIV2Metric.AdsPublisherReportingVideo2DConversionRate,
    constantBand: { ...ctrBenchmarkBandCopy, ...benchmark },
  }) as const satisfies ChartConfig;

// Developer product ids are positive, so filtering on this matches no rows.
export const NO_REWARD_ID = '0';

// The same CTR, one series per reward item. The reward dimension has no
// server-side name lookup, so series show the raw reward id unless the chart is
// rendered under a `DeveloperProductNameMapProvider` (see `RewardItemCtrChart`).
//
// `title` is a translated string because the chart title is not registered yet;
// `titleLabel` renders ahead of `titleKey`, which stays as the fallback.
// The benchmark band is omitted for product types it was not tuned for.
//
// Scoped to one placement because reward items are configured per placement,
// so lines from different placements are not comparable. The reward filter
// keeps out rows logged without a reward id, which would otherwise chart as an
// "Unknown" line. An id no reward can have stands in for "nothing" when the
// placement has no reward items, as `sanitizeFilterValuesForBackend` drops a
// filter with no values.
const makeRewardItemCtrChartConfig = ({
  title,
  benchmark,
  placementId,
  rewardIds,
}: {
  title: string;
  benchmark?: CtrBenchmarkBounds;
  placementId: string;
  rewardIds: readonly string[];
}) =>
  ({
    ...baseSplineChartConfigWithAverageSummary,
    chartKey: 'RewardItemCtr',
    titleKey: configConstants.ClickThroughRateTitleKey,
    titleLabel: title,
    definitionTooltipKey: configConstants.ClickThroughRateDescriptionKey,
    metric: RAQIV2Metric.AdsPublisherReportingVideo2DConversionRate,
    overrides: {
      breakdown: { override: [RAQIV2Dimension.AdRewardId] },
      filter: {
        intersect: [
          { dimension: RAQIV2Dimension.AdPlacementId, values: [placementId] },
          {
            dimension: RAQIV2Dimension.AdRewardId,
            values: rewardIds.length > 0 ? [...rewardIds] : [NO_REWARD_ID],
          },
        ],
      },
    },
    hideTotalSeriesInChart: true,
    ...(benchmark ? { constantBand: { ...ctrBenchmarkBandCopy, ...benchmark } } : {}),
  }) as const satisfies ChartConfig;

export default {
  makeManagedRewardedCtrChartConfig,
  makeRewardItemCtrChartConfig,
};
