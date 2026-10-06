import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

enum AnalyticsViewType {
  Overview = 'Overview',
  RewardedAds = 'RewardedAds',
  ManagedRewarded = 'ManagedRewarded',
  VideoAds = 'VideoAds',
  PortalAds = 'PortalAds',
  ImageAds = 'ImageAds',
}

interface AnalyticsView {
  type: AnalyticsViewType;
  nameKey: TranslationKey;
}

// Managed Rewarded has no chip of its own: it is the Roblox-owned product type
// of the rewarded video tab, picked from the tab's Product type selector. It
// keeps its own view type so `adType` deep links can still land on it.
const analyticsViewItems: AnalyticsView[] = [
  {
    type: AnalyticsViewType.Overview,
    nameKey: translationKey('Heading.Overview', TranslationNamespace.ImmersiveAdsAnalytics),
  },
  {
    type: AnalyticsViewType.RewardedAds,
    nameKey: translationKey('Heading.RewardedAds', TranslationNamespace.ImmersiveAdsAnalytics),
  },
  {
    type: AnalyticsViewType.VideoAds,
    nameKey: translationKey('Heading.ImmersiveVideo', TranslationNamespace.ImmersiveAdsAnalytics),
  },
  {
    type: AnalyticsViewType.ImageAds,
    nameKey: translationKey('Heading.ImmersiveImage', TranslationNamespace.ImmersiveAdsAnalytics),
  },
  {
    type: AnalyticsViewType.PortalAds,
    nameKey: translationKey('Heading.ImmersivePortal', TranslationNamespace.ImmersiveAdsAnalytics),
  },
];

// The design also has an "In-game template" product type. It is left out until
// template placements can be told apart from custom ones; the placement type
// field only distinguishes Play with Reward from everything else.
enum RewardedProductType {
  RobloxOwned = 'RobloxOwned',
  InGameCustom = 'InGameCustom',
}

const rewardedProductTypeToViewType: Record<RewardedProductType, AnalyticsViewType> = {
  [RewardedProductType.RobloxOwned]: AnalyticsViewType.ManagedRewarded,
  [RewardedProductType.InGameCustom]: AnalyticsViewType.RewardedAds,
};

export {
  AnalyticsViewType,
  RewardedProductType,
  analyticsViewItems,
  rewardedProductTypeToViewType,
};
export type { AnalyticsView };
