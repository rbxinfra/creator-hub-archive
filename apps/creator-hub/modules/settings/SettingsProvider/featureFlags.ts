/**
 * This registry is the single source of truth for all frontend client settings managed by admin site.
 * keep consistent with Roblox.Platform.ClientSettings.Properties.ClientApplications value for CreatorDashboard
 *   Prod: https://admin.simulprod.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard
 *   Sitetest1: https://admin.sitetest1.simulpong.com/application-settings?groupName=Roblox.Platform.ClientSettings.Properties.ClientApplications&namePattern=CreatorDashboard&valuePattern=
 */
export enum FeatureFlagName {
  enableExample = 'enableExample',
  enableActivityFeedLocation = 'enableActivityFeedLocation',
  enableDevexMaintenanceBanner = 'enableDevexMaintenanceBanner',
  enablePlayerFeedbackCategoryResetBeforeResponse = 'enablePlayerFeedbackCategoryResetBeforeResponse',
  enableEnvironments = 'enableEnvironments',
  enableYourPlaceCreationExperimentDate = 'enableYourPlaceCreationExperimentDate',
  unratedExperienceBannerLink = 'unratedExperienceBannerLink',
  enableRentables = 'enableRentables',
  enableImageTranslationEnrollment = 'enableImageTranslationEnrollment',
  enableImageTranslationListingTab = 'enableImageTranslationListingTab',
  enableSharedTranslationListComponents = 'enableSharedTranslationListComponents',
  showTaxonomyOnAvatarItemAnalyticsTab = 'showTaxonomyOnAvatarItemAnalyticsTab',
  serverManagementShowShutdownServers = 'serverManagementShowShutdownServers',
  enableIpPlatformConditionalOffers = 'enableIpPlatformConditionalOffers',
  enableGroupModerationPage = 'enableGroupModerationPage',
  isHdEnabled = 'isHdEnabled',
  enableReducedMarketplaceVisibilityBanner = 'enableReducedMarketplaceVisibilityBanner',
  enableCoreContentGatedBanner = 'enableCoreContentGatedBanner',
  enableAudioUploadRevamp = 'enableAudioUploadRevamp',
  enableRtbfSetting = 'enableRtbfSetting',
  rtbfSettingAllowlist = 'rtbfSettingAllowlist',
  enable2D3DUnificationBanner = 'enable2D3DUnificationBanner',
  unification2D3DBannerLearnMoreUrl = 'unification2D3DBannerLearnMoreUrl',
  enableUgcUploadPublishBlockBanner = 'enableUgcUploadPublishBlockBanner',
  enableIpPlatformMatchesTableEsIndexImprovements = 'enableIpPlatformMatchesTableEsIndexImprovements',
  enableEmissive = 'enableEmissive',
}

export type FeatureFlagValue = string | number | boolean;

// Helper preserves literal value types per key and enforces all enum keys are present
const defineFeatureFlagDefaults = <T extends { readonly [K in FeatureFlagName]: FeatureFlagValue }>(
  t: T,
) => t;

export const featureFlagDefaults = defineFeatureFlagDefaults({
  [FeatureFlagName.enableExample]: false,
  [FeatureFlagName.enableActivityFeedLocation]: false,
  [FeatureFlagName.enableDevexMaintenanceBanner]: false,
  [FeatureFlagName.enablePlayerFeedbackCategoryResetBeforeResponse]: false,
  [FeatureFlagName.enableEnvironments]: false,
  [FeatureFlagName.enableYourPlaceCreationExperimentDate]: new Date('2025-09-23').toISOString(),
  [FeatureFlagName.unratedExperienceBannerLink]: '',
  [FeatureFlagName.enableRentables]: false,

  [FeatureFlagName.enableImageTranslationEnrollment]: false,
  [FeatureFlagName.enableImageTranslationListingTab]: false,
  [FeatureFlagName.enableSharedTranslationListComponents]: false,
  [FeatureFlagName.showTaxonomyOnAvatarItemAnalyticsTab]: false,
  [FeatureFlagName.serverManagementShowShutdownServers]: false,
  [FeatureFlagName.enableIpPlatformConditionalOffers]: false,
  [FeatureFlagName.enableGroupModerationPage]: false,
  [FeatureFlagName.isHdEnabled]: false,
  [FeatureFlagName.enableReducedMarketplaceVisibilityBanner]: false,
  [FeatureFlagName.enableCoreContentGatedBanner]: false,
  [FeatureFlagName.enableAudioUploadRevamp]: false,
  [FeatureFlagName.enableRtbfSetting]: false,
  [FeatureFlagName.rtbfSettingAllowlist]: '',
  [FeatureFlagName.enable2D3DUnificationBanner]: false,
  [FeatureFlagName.unification2D3DBannerLearnMoreUrl]: '',
  [FeatureFlagName.enableUgcUploadPublishBlockBanner]: false,
  [FeatureFlagName.enableIpPlatformMatchesTableEsIndexImprovements]: false,
  [FeatureFlagName.enableEmissive]: false,
} as const);
