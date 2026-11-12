import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

enum AnalyticsViewType {
  Overview = 'Overview',
  RewardedAds = 'RewardedAds',
  ManagedRewarded = 'ManagedRewarded',
  TemplateRewarded = 'TemplateRewarded',
  VideoAds = 'VideoAds',
  PortalAds = 'PortalAds',
  ImageAds = 'ImageAds',
}

interface AnalyticsView {
  type: AnalyticsViewType;
  nameKey: TranslationKey;
}

// Managed Rewarded and Template Rewarded have no chip of their own: they are the
// Roblox-owned and In-game template product types of the rewarded video tab,
// picked from the tab's Product type selector. They keep their own view types so
// `adType` deep links can still land on them.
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

enum RewardedProductType {
  RobloxOwned = 'RobloxOwned',
  InGameTemplate = 'InGameTemplate',
  InGameCustom = 'InGameCustom',
}

const rewardedProductTypeToViewType: Record<RewardedProductType, AnalyticsViewType> = {
  [RewardedProductType.RobloxOwned]: AnalyticsViewType.ManagedRewarded,
  [RewardedProductType.InGameTemplate]: AnalyticsViewType.TemplateRewarded,
  [RewardedProductType.InGameCustom]: AnalyticsViewType.RewardedAds,
};

// One-time coachmarks. The placement coachmark waits for the product type one so
// the two never show at once.
const PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY = 'immersiveAdsAnalyticsProductTypeCoachmarkSeen';
const PLACEMENT_COACHMARK_SEEN_STORAGE_KEY = 'immersiveAdsAnalyticsPlacementCoachmarkSeen';

export {
  AnalyticsViewType,
  PLACEMENT_COACHMARK_SEEN_STORAGE_KEY,
  PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY,
  RewardedProductType,
  analyticsViewItems,
  rewardedProductTypeToViewType,
};
export type { AnalyticsView };
