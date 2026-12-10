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
import { robuxRewardsAnalyticsAlertConfig } from './components/RobuxRewardsAnalyticsAlert';
import cardConfigs from './configs/cardConfigs';
import chartConfigs from './configs/chartConfigs';
import configConstants from './configs/configConstants';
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

// Rewarded video page layout, organized into two sections per updated design:
//   1. Earnings overview
//   2. Impressions breakdown
//
// All redesign summary cards opt into `showComparisonChip` for the inline
// period-over-period chip.
//
// Both card rows use `RowLayout` so summary cards render at their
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
      cardConfigs.rewardRateCardConfig,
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
];

// Per reward item section of the Managed Rewarded page, one full-width row per
// panel. The panels are built in `AnalyticsPageContentV2` because they need
// translated titles, the universe and the developer product client.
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
// video tab, covering Play with Reward placements. Its independent metrics are
// earnings, impressions, EPM, and the optional per-reward clicks and rewards table.
export const makeManagedRewardedPageLayout = (
  rewardItemSection: RAQIV2UIComponent[] = [],
): RAQIV2UIComponent[] => [
  // Hidden unless the placement has only Robux rewards since an empty full-width row collapses.
  {
    type: RAQIV2SpecialLayoutType.FullWidthLayout,
    items: [robuxRewardsAnalyticsAlertConfig],
  },
  {
    type: RAQIV2SpecialLayoutType.RowLayout,
    items: [
      cardConfigs.totalEarningsCardConfig,
      cardConfigs.totalImpressionsCardConfig,
      cardConfigs.epmCardConfig,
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
  ...rewardItemSection,
];

export const managedRewardedPageLayout: RAQIV2UIComponent[] = makeManagedRewardedPageLayout();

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
