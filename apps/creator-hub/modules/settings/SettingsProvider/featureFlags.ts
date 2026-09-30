/**
 * This registry is the single source of truth for all frontend client settings managed by admin site.
 * keep consistent with Roblox.Platform.ClientSettings.Properties.ClientApplications value for CreatorDashboard
 *   Prod: https://admin.simulprod.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard
 *   Sitetest1: https://admin.sitetest1.simulpong.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard&valuePattern=
 */
export enum FeatureFlagName {
  enableActivityFeedLocation = 'enableActivityFeedLocation',
  enableEnvironments = 'enableEnvironments',
  enableYourPlaceCreationExperimentDate = 'enableYourPlaceCreationExperimentDate',
  unratedExperienceBannerLink = 'unratedExperienceBannerLink',
  enableRentables = 'enableRentables',
  enableImageTranslationEnrollment = 'enableImageTranslationEnrollment',
  enableImageTranslationListingTab = 'enableImageTranslationListingTab',
  enableSharedTranslationListComponents = 'enableSharedTranslationListComponents',
  enableIpPlatformConditionalOffers = 'enableIpPlatformConditionalOffers',
  enableGroupModerationPage = 'enableGroupModerationPage',
  enableReducedMarketplaceVisibilityBanner = 'enableReducedMarketplaceVisibilityBanner',
  enableRtbfSetting = 'enableRtbfSetting',
  rtbfSettingAllowlist = 'rtbfSettingAllowlist',
  enableIpPlatformMatchesTableEsIndexImprovements = 'enableIpPlatformMatchesTableEsIndexImprovements',
}

export type FeatureFlagValue = string | number | boolean;

// Helper preserves literal value types per key and enforces all enum keys are present
const defineFeatureFlagDefaults = <T extends { readonly [K in FeatureFlagName]: FeatureFlagValue }>(
  t: T,
) => t;

export const featureFlagDefaults = defineFeatureFlagDefaults({
  [FeatureFlagName.enableActivityFeedLocation]: false,
  [FeatureFlagName.enableEnvironments]: false,
  [FeatureFlagName.enableYourPlaceCreationExperimentDate]: new Date('2025-09-23').toISOString(),
  [FeatureFlagName.unratedExperienceBannerLink]: '',
  [FeatureFlagName.enableRentables]: false,

  [FeatureFlagName.enableImageTranslationEnrollment]: false,
  [FeatureFlagName.enableImageTranslationListingTab]: false,
  [FeatureFlagName.enableSharedTranslationListComponents]: false,
  [FeatureFlagName.enableIpPlatformConditionalOffers]: false,
  [FeatureFlagName.enableGroupModerationPage]: false,
  [FeatureFlagName.enableReducedMarketplaceVisibilityBanner]: false,
  [FeatureFlagName.enableRtbfSetting]: false,
  [FeatureFlagName.rtbfSettingAllowlist]: '',
  [FeatureFlagName.enableIpPlatformMatchesTableEsIndexImprovements]: false,
} as const);
