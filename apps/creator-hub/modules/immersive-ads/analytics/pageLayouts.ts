import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import {
  OnboardingFeatureKey,
  OnboardingStepKey,
} from '@modules/experience-analytics-shared/constants/onboardingTipsConfigs';
import type {
  AnalyticsComponentConfig,
  RAQIV2UIComponent,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import cardConfigs from './configs/cardConfigs';
import chartConfigs from './configs/chartConfigs';
import configConstants from './configs/configConstants';
import managedRewardedChartConfigs, {
  defaultCtrBenchmarkBounds,
} from './configs/managedRewardedChartConfigs';
import type { CtrBenchmarkBounds } from './configs/managedRewardedChartConfigs';
import rewardedVideoChartConfigs from './configs/rewardedVideoChartConfigs';
import { AnalyticsViewType } from './utils';

export const overviewPageLayout: RAQIV2UIComponent[] = [
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [chartConfigs.totalRevenueRobuxChartConfig, chartConfigs.totalImpressionsChartConfig],
  },
  chartConfigs.totalRevenueRobuxPieChartConfig,
  chartConfigs.totalImpressionsPieChartConfig,
];

export const overviewPageLayoutRedesign: RAQIV2UIComponent[] = [
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [chartConfigs.overviewEarningsChartConfig, chartConfigs.overviewImpressionsChartConfig],
  },
  {
    type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
    items: [
      chartConfigs.overviewEarningsByFormatChartConfig,
      chartConfigs.overviewImpressionsByFormatChartConfig,
    ],
    stackOnCompact: true,
  },
];

const portalsPageLayout: RAQIV2UIComponent[] = [
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [chartConfigs.portalEarningsChartConfig],
  },
  {
    type: RAQIV2SpecialLayoutType.VerticalPriorityLayout,
    firstColumn: [chartConfigs.totalTeleportsSummaryChartConfig],
    secondColumn: [chartConfigs.portalsEarningsPerTeleportChartConfig],
  },
];

// Rewarded video page layout, organized into three sections per updated design:
//   1. Earnings overview
//   2. Impressions breakdown
//   3. EPM breakdown
//
// All redesign summary cards opt into `showComparisonChip` for the inline
// period-over-period chip.
//
// All three card rows use `RowLayout` so summary cards render at their
// intrinsic width and reflow responsively across breakpoints, matching the
// existing pattern used by other analytics pages (e.g. recommendation
// service, store, avatar item monetization, funnel).
export const rewardedVideoPageLayout: RAQIV2UIComponent[] = [
  // Section 1: Earnings overview
  {
    type: RAQIV2SpecialLayoutType.SectionTitle,
    titleKey: configConstants.EarningsOverviewSectionTitleKey,
    onboardingTipsConfig: {
      featureKey: OnboardingFeatureKey.CreatorHubAnalyticsImmersiveAdsRewardedVideo,
      stepKey: OnboardingStepKey.RewardedVideoEarningsOverview,
    },
  },
  {
    type: RAQIV2SpecialLayoutType.RowLayout,
    items: [
      cardConfigs.totalImpressionsCardConfig,
      cardConfigs.epmCardConfig,
      cardConfigs.totalEarningsCardConfig,
    ],
  },
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [rewardedVideoChartConfigs.rewardedVideoEarningsChartConfig],
  },

  // Section 2: Impressions breakdown
  {
    type: RAQIV2SpecialLayoutType.SectionTitle,
    titleKey: configConstants.ImpressionsBreakdownSectionTitleKey,
    onboardingTipsConfig: {
      featureKey: OnboardingFeatureKey.CreatorHubAnalyticsImmersiveAdsRewardedVideo,
      stepKey: OnboardingStepKey.RewardedVideoImpressionsBreakdown,
    },
  },
  {
    type: RAQIV2SpecialLayoutType.RowLayout,
    items: [
      cardConfigs.optInRateCardConfig,
      cardConfigs.dailyUniqueViewersCardConfig,
      cardConfigs.frequencyCardConfig,
      cardConfigs.totalImpressionsCardConfig,
    ],
  },
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [rewardedVideoChartConfigs.rewardedVideoTotalImpressionsChartConfig],
  },
  {
    type: RAQIV2SpecialLayoutType.VerticalPriorityLayout,
    firstColumn: [rewardedVideoChartConfigs.rewardedVideoOptInRateChartConfig],
    secondColumn: [rewardedVideoChartConfigs.rewardedVideoFrequencyChartConfig],
  },

  // Section 3: EPM breakdown
  {
    type: RAQIV2SpecialLayoutType.SectionTitle,
    titleKey: configConstants.EpmBreakdownSectionTitleKey,
    onboardingTipsConfig: {
      featureKey: OnboardingFeatureKey.CreatorHubAnalyticsImmersiveAdsRewardedVideo,
      stepKey: OnboardingStepKey.RewardedVideoEpmBreakdown,
    },
  },
  {
    type: RAQIV2SpecialLayoutType.RowLayout,
    items: [
      cardConfigs.fillRateCardConfigV2,
      cardConfigs.showRateCardConfig,
      cardConfigs.rewardRateCardConfig,
      cardConfigs.epmCardConfig,
    ],
  },
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [rewardedVideoChartConfigs.rewardedVideoFunnelChartConfig],
  },
];

// Per reward item section shared by the Roblox-owned and In-game template
// product types, one full-width row per panel. The panels are built in
// `AnalyticsPageContentV2` because they need translated titles, the universe and
// the developer product client.
export const makeRewardItemPerformanceSection = (
  panels: AnalyticsComponentConfig[],
): RAQIV2UIComponent[] => [
  {
    type: RAQIV2SpecialLayoutType.SectionTitle,
    titleKey: configConstants.RewardItemPerformanceSectionTitleKey,
  },
  ...panels.map((panel) => ({
    type: RAQIV2SpecialLayoutType.FullWidthLayout as const,
    items: [panel],
  })),
];

// Managed Rewarded page layout: the Roblox-owned product type of the rewarded
// video tab, covering Play with Reward placements. Unlike the In-game custom
// product type this is a short page — one summary row, earnings and impressions
// side by side, then CTR.
//
// Without the reward item section, the summary row deliberately carries no CTR
// card. CTR keeps its full-width chart below, and that chart's own average is
// where the aggregate number lives, so the card would be a duplicate of it.
//
// The reward item performance section is appended behind
// `isRewardItemAnalyticsEnabled`; see `makeRewardItemPerformanceSection`. It
// replaces the CTR chart rather than following it, because its CTR by reward
// chart carries the same benchmark band and would otherwise read as a
// duplicate. It is shown even when a placement has a single reward item, as
// the reward name on the line and in the funnel table is useful on its own.
//
// The CTR by reward chart only covers one placement and its current reward
// items, so it misses placements without rewards, removed rewards, and rows
// logged without a reward id. The CTR card takes over the aggregate in that
// case, so the tab still has a CTR that covers all of its traffic.
//
// The Video2D metrics behind this layout blend Play with Reward with
// in-experience rewarded video, so the product type is scoped by a page-level
// filter on the universe's Play with Reward placement ids, applied in
// `AnalyticsPageContentV2`. That filter applies to every panel here, which is why
// earnings and impressions can reuse the shared configs rather than needing
// Managed-Rewarded-specific copies.
//
// Takes the CTR benchmark bounds and the reward item section as arguments
// because they depend on flags resolved in `AnalyticsPageContentV2`; everything
// else here is static.
export const makeManagedRewardedPageLayout = (
  ctrBenchmark: CtrBenchmarkBounds,
  rewardItemSection: RAQIV2UIComponent[] = [],
): RAQIV2UIComponent[] => [
  {
    type: RAQIV2SpecialLayoutType.RowLayout,
    items: [
      cardConfigs.totalEarningsCardConfig,
      cardConfigs.totalImpressionsCardConfig,
      cardConfigs.epmCardConfig,
      ...(rewardItemSection.length > 0 ? [cardConfigs.ctrCardConfig] : []),
    ],
  },
  {
    type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
    items: [
      rewardedVideoChartConfigs.rewardedVideoEarningsChartConfig,
      rewardedVideoChartConfigs.rewardedVideoTotalImpressionsChartConfig,
    ],
    stackOnCompact: true,
  },
  ...(rewardItemSection.length > 0
    ? rewardItemSection
    : [
        {
          type: RAQIV2SpecialLayoutType.FullWidthLayout as const,
          items: [managedRewardedChartConfigs.makeManagedRewardedCtrChartConfig(ctrBenchmark)],
        },
      ]),
];

export const managedRewardedPageLayout: RAQIV2UIComponent[] =
  makeManagedRewardedPageLayout(defaultCtrBenchmarkBounds);

// In-game template shares the In-game custom layout, plus the reward item
// section: template placements are the ones whose reward items Creator Hub
// manages, so it is the other product type with per-reward data to show.
export const makeTemplateRewardedPageLayout = (
  rewardItemSection: RAQIV2UIComponent[],
): RAQIV2UIComponent[] =>
  rewardItemSection.length > 0
    ? [...rewardedVideoPageLayout, ...rewardItemSection]
    : rewardedVideoPageLayout;

const immersiveVideoPageLayout: RAQIV2UIComponent[] = [
  {
    type: RAQIV2SpecialLayoutType.VerticalPriorityLayout,
    firstColumn: [chartConfigs.immersiveVideoEarningsChartConfig],
    secondColumn: [chartConfigs.immersiveVideoViewsChartConfig],
  },
];

const immersiveImagePageLayout: RAQIV2UIComponent[] = [
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [chartConfigs.immersiveDisplayEarningsChartConfig],
  },
  {
    type: RAQIV2SpecialLayoutType.VerticalPriorityLayout,
    firstColumn: [chartConfigs.immersiveDisplayImpressionsChartConfig],
    secondColumn: [chartConfigs.immersiveDisplayEPMChartConfig],
  },
];

// Map of AnalyticsViewType to corresponding page layout
export const analyticsViewTypeToPageLayoutMap: Record<AnalyticsViewType, RAQIV2UIComponent[]> = {
  [AnalyticsViewType.Overview]: overviewPageLayout,
  [AnalyticsViewType.RewardedAds]: rewardedVideoPageLayout,
  [AnalyticsViewType.ManagedRewarded]: managedRewardedPageLayout,
  [AnalyticsViewType.TemplateRewarded]: rewardedVideoPageLayout,
  [AnalyticsViewType.VideoAds]: immersiveVideoPageLayout,
  [AnalyticsViewType.ImageAds]: immersiveImagePageLayout,
  [AnalyticsViewType.PortalAds]: portalsPageLayout,
};

export const viewTypeSpecificFilters: Record<AnalyticsViewType, RAQIV2Dimension[]> = {
  [AnalyticsViewType.Overview]: [RAQIV2Dimension.AdFormat],
  [AnalyticsViewType.RewardedAds]: [],
  [AnalyticsViewType.ManagedRewarded]: [],
  [AnalyticsViewType.TemplateRewarded]: [],
  [AnalyticsViewType.VideoAds]: [],
  [AnalyticsViewType.ImageAds]: [],
  [AnalyticsViewType.PortalAds]: [],
};

export const viewTypeSpecificBreakdownDimensions: Record<AnalyticsViewType, RAQIV2Dimension[]> = {
  [AnalyticsViewType.Overview]: [RAQIV2Dimension.AdFormat, RAQIV2Dimension.AdInstanceName],
  [AnalyticsViewType.RewardedAds]: [RAQIV2Dimension.AdPlacementId],
  [AnalyticsViewType.ManagedRewarded]: [RAQIV2Dimension.AdPlacementId],
  [AnalyticsViewType.TemplateRewarded]: [RAQIV2Dimension.AdPlacementId],
  [AnalyticsViewType.VideoAds]: [RAQIV2Dimension.AdInstanceName],
  [AnalyticsViewType.ImageAds]: [RAQIV2Dimension.AdInstanceName],
  [AnalyticsViewType.PortalAds]: [RAQIV2Dimension.AdInstanceName],
};

export const viewTypeDefaultBreakdownDimension: Record<AnalyticsViewType, TRAQIV2Dimension[]> = {
  [AnalyticsViewType.Overview]: [RAQIV2Dimension.AdFormat],
  [AnalyticsViewType.RewardedAds]: [],
  [AnalyticsViewType.ManagedRewarded]: [],
  [AnalyticsViewType.TemplateRewarded]: [],
  [AnalyticsViewType.VideoAds]: [],
  [AnalyticsViewType.ImageAds]: [],
  [AnalyticsViewType.PortalAds]: [],
};
