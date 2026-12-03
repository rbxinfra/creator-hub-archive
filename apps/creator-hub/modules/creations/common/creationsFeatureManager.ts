import type { Locale } from '@rbx/intl';
import {
  analyticsAudienceNavigationItem,
  analyticsBadgeServiceNavigationItem,
  analyticsConfigsNavigationItem,
  analyticsCrashesNavigationItem,
  analyticsCustomDashboardsManageNavigationItem,
  analyticsDataStoresNavigationItem,
  analyticsExploreNavigationItem,
  analyticsEngagementNavigationItem,
  analyticsErrorReportNavigationItem,
  analyticsExperienceCreatorRewardsNavigationItem,
  analyticsGenerativeAINavigationItem,
  analyticsExperimentsNavigationItem,
  analyticsHttpServiceNavigationItem,
  analyticsImmersiveAdsNavigationItem,
  analyticsItemMonetizationAvatarItemsNavigationItem,
  analyticsItemMonetizationDeveloperProductsNavigationItem,
  analyticsItemMonetizationPassesNavigationItem,
  analyticsMemoryStoresNavigationItem,
  analyticsMessagingServiceNavigationItem,
  analyticsQueueServiceNavigationItem,
  analyticsBountyPayoutsNavigationItem,
  analyticsPerformanceNavigationItem,
  analyticsAvatarCreationTokensNavigationItem,
  analyticsRecommendedEventsEconomyNavigationItem,
  analyticsRecommendedEventsFunnelsNavigationItem,
  analyticsRecommendedEventsJourneyNavigationItem,
  analyticsRetentionNavigationItem,
  analyticsSpeechToTextNavigationItem,
  analyticsSubscriptionsNavigationItem,
  analyticsTextToSpeechNavigationItem,
  analyticsVideoServiceNavigationItem,
  analyticsUserAcquisitionNavigationItem,
  analyticsAlertsNavigationItem,
} from '@modules/charts-generic/constants/analyticsNavigationItems';
import type { UniversePermissions } from '@modules/clients/universePermissions';
import type { AnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { Item } from '@modules/miscellaneous/common';
import { www } from '@modules/miscellaneous/urls';
import NavigationFeatureManager from '@modules/navigation/feature/implementations/NavigationFeatureManager';
import type Feature from '@modules/navigation/feature/interfaces/Feature';
import { creationsNavigationLayout } from './constants/creationsNavigationLayout';
import type CreationsCustomSettings from './interfaces/CreationsCustomSettings';
import { buildNavigationLayout } from './utils/buildNavigationLayout';

const { getSponsorExperienceUrl } = www;
export type CreationsFeatureSettings = CreationsCustomSettings & {
  canConfigure: boolean;
  canConfigureExperienceEvents: boolean;
  isStudioCompatible: boolean;
  // False until the game loads, and for a restricted game (id 0) or one whose details failed.
  hasValidUniverseId: boolean;
  permissions: UniversePermissions | null;
  canManageWebhooks: boolean;
  locale: Locale | null;
  shouldHideSocialLinksSection: boolean;
  canGetSelectEligibilityData: boolean;
  // isClientSessionsEnabled and isPresetChatEnabled are undefined until their flags resolve. Items
  // shown only when one is off must check `=== false`, or they'd show and then vanish.
  isClientSessionsEnabled: boolean | undefined;
  isObservabilityDataCapturesEnabled: boolean;
  enablePlayerSupport: boolean;
  isAnalyticsAssistantChatEnabled: boolean;
  isLeaderboardConfigsEnabled: boolean;
  isPresetChatEnabled: boolean | undefined;
  showVideoServiceDashboard: boolean;
  isJourneysEnabled: boolean;
  canViewMonitoringNavigation: boolean;
  isQueueServiceAnalyticsEnabled: boolean;
  isBadgeServiceAnalyticsEnabled: boolean;
  isOwnershipTransferTarget: boolean;
  enableEnvironments: boolean;
  isEnhancedAntiCheatEnabled: boolean;
  isGameAppealsEnabled: boolean;
  canEditGame: boolean;
  isComputeFunctionsEnabled: boolean;
} & Pick<
    AnalyticsExperiencePermissions,
    'userCanViewAnalyticsForUniverse' | 'userCanManageAnalyticsAlertForUniverse'
  >;

const NO_HEADER_SECTION_TITLE_KEY = undefined;
export const GameLeftNavigationSectionTitleKeys = [
  NO_HEADER_SECTION_TITLE_KEY,
  'Heading.Content',
  'Heading.Access',
  'Heading.Community',
  'Heading.RealtimeMonitoring',
  'Heading.Analytics',
  'Heading.Monetization',
  'Heading.Advertisements',
  'Heading.Other',
];

function isSomeSubFeaturesEnabled(
  subFeatures: Feature<CreationsFeatureSettings>[],
  settings?: CreationsFeatureSettings,
) {
  return subFeatures.some(({ isEnabledOnSettings }) =>
    isEnabledOnSettings ? isEnabledOnSettings(settings) : true,
  );
}

const overviewFeature: Feature<CreationsFeatureSettings> = {
  key: 'overview',
  nameKey: 'Heading.Overview',
  path: '/overview',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure ?? false) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false) ||
    (settings?.isOwnershipTransferTarget ?? false),
};

const publishingFeature: Feature<CreationsFeatureSettings> = {
  key: 'publishing',
  nameKey: 'Heading.ManageAudience',
  path: '/manage-audience',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

// Settings

const gameDetailsFeature: Feature<CreationsFeatureSettings> = {
  key: 'gameDetails',
  nameKey: 'Heading.GameDetails',
  path: '/game-details',
  sectionTitleKey: 'Heading.Settings',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const contentRatingFeature: Feature<CreationsFeatureSettings> = {
  key: 'contentRating',
  nameKey: 'Heading.ContentRating',
  path: '/content-rating',
  sectionTitleKey: 'Heading.Settings',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

const gameJoinFeature: Feature<CreationsFeatureSettings> = {
  key: 'gameJoin',
  nameKey: 'Heading.AdvancedSettings',
  path: '/advanced-settings',
  sectionTitleKey: 'Heading.Settings',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

// Content

const placesFeature: Feature<CreationsFeatureSettings> = {
  key: 'places',
  nameKey: 'Heading.Places',
  path: '/places',
  subPath: '/places/manage',
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const environmentsFeature: Feature<CreationsFeatureSettings> = {
  key: 'environments',
  nameKey: 'Heading.Environments',
  path: '/environments',
  subPath: '/environments/new_environment',
  altMatchPaths: ['/environments/new_environment', /\/environments\/[^/]+\/configure$/],
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure && settings?.enableEnvironments) ?? false,
};

const assetPermissionsFeature: Feature<CreationsFeatureSettings> = {
  key: 'permissions',
  nameKey: 'Heading.Permissions', // in TranslationNamespace.Navigation
  path: '/permissions',
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const localizationFeature: Feature<CreationsFeatureSettings> = {
  key: 'localization',
  nameKey: 'Heading.Localization',
  path: '/localization',
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const activityFeedFeature: Feature<CreationsFeatureSettings> = {
  key: 'activityFeed',
  nameKey: 'Heading.ActivityFeed',
  path: '/activity-history',
};

const playerSupportFeature: Feature<CreationsFeatureSettings> = {
  key: 'playerSupport',
  nameKey: 'Heading.PlayerSupport',
  path: '/player-support',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.enablePlayerSupport ?? false,
};

// Access

const communicationSettingsFeature: Feature<CreationsFeatureSettings> = {
  key: 'communication-settings',
  nameKey: 'Heading.CommunicationSettings',
  path: '/communication-settings',
  sectionTitleKey: 'Heading.Access',
  // When the Chat page is available, communication settings live under its Settings tab instead.
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    settings?.isPresetChatEnabled === false,
};

const matchmakingFeature: Feature<CreationsFeatureSettings> = {
  key: 'matchmaking',
  nameKey: 'Heading.CustomMatchmaking',
  path: '/matchmaking',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const serverManagementFeature: Feature<CreationsFeatureSettings> = {
  key: 'serverManagement',
  nameKey: 'Heading.ServerManagement',
  path: '/server-management',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    settings?.isClientSessionsEnabled === false,
};

const observabilityServerManagementFeature: Feature<CreationsFeatureSettings> = {
  ...serverManagementFeature,
  key: 'observabilityServerManagement',
  path: '/observability/server-management',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    (settings?.isClientSessionsEnabled ?? false),
};

const computeFunctionsFeature: Feature<CreationsFeatureSettings> = {
  key: 'computeFunctions',
  nameKey: 'Heading.ComputeFunctions',
  displayName: 'Compute Functions',
  path: '/compute-functions',
  altMatchPaths: [
    '/compute-functions/create-compute-function',
    /\/compute-functions\/[^/]+\/invocations(\/[^/]+)?$/,
  ],
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    (settings?.isComputeFunctionsEnabled ?? false),
};

const clientSessionsFeature: Feature<CreationsFeatureSettings> = {
  key: 'clientSessions',
  nameKey: 'Heading.ClientSessions',
  path: '/observability/client-sessions',
  subPath: '/observability/client-sessions/[sessionId]',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.isClientSessionsEnabled ?? false),
};

const observabilityDataCapturesFeature: Feature<CreationsFeatureSettings> = {
  key: 'observabilityDataCaptures',
  nameKey: 'Heading.DataCaptures',
  displayName: 'Data captures',
  path: '/observability/data-captures',
  altMatchPaths: [
    '/observability/data-captures/create',
    /\/observability\/data-captures\/[^/]+\/edit$/,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    (settings?.isObservabilityDataCapturesEnabled ?? false),
};

// Secrets

const secretsFeature: Feature<CreationsFeatureSettings> = {
  key: 'secrets',
  nameKey: 'Heading.Secrets',
  path: '/secrets',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

const webhooksFeature: Feature<CreationsFeatureSettings> = {
  key: 'webhooks',
  nameKey: 'Heading.Webhooks',
  path: '/webhooks',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canManageWebhooks ?? false) &&
    (settings?.isExperienceWebhooksEnabled ?? false),
};

const dataStoresManagerFeature: Feature<CreationsFeatureSettings> = {
  key: 'dataStoresManager',
  nameKey: 'Heading.DataStoresManager',
  path: '/analytics/data-stores',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

const leaderboardFeature: Feature<CreationsFeatureSettings> = {
  key: 'leaderboard',
  nameKey: 'Heading.Leaderboard',
  path: '/leaderboard',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.permissions?.canPublish ?? false) &&
    (settings?.isLeaderboardConfigsEnabled ?? false),
};

const extendedServicesUnlockFeature: Feature<CreationsFeatureSettings> = {
  key: 'extendedServicesUnlock',
  nameKey: 'Heading.ExtendedServices',
  path: '/extended-services',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

const feedbackFeature: Feature<CreationsFeatureSettings> = {
  key: 'feedback',
  nameKey: 'Heading.Feedback',
  path: '/feedback',
  sectionTitleKey: 'Heading.Access',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

//  Engagement

const eventsAndUpdatesFeature: Feature<CreationsFeatureSettings> = {
  key: 'eventsAndUpdates',
  nameKey: 'Heading.EEEventsAndUpdates',
  path: '/events',
  sectionTitleKey: 'Heading.Community',
  isEnabledOnSettings: (settings) =>
    ((settings?.canConfigureExperienceEvents ?? false) &&
      (settings?.isExperienceCreatedByCurrentUserOrGroup ?? false)) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const socialLinkFeature: Feature<CreationsFeatureSettings> = {
  key: 'socialLinks',
  nameKey: 'Heading.SocialLinks',
  path: '/social-links',
  sectionTitleKey: 'Heading.Community',
  isEnabledOnSettings: (settings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    !settings?.shouldHideSocialLinksSection,
};

const notificationsFeature: Feature<CreationsFeatureSettings> = {
  key: 'notifications',
  nameKey: 'Heading.Notifications',
  path: '/notifications',
  sectionTitleKey: 'Heading.Community',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const recommendationServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'recommendationService',
  nameKey: 'Heading.RecommendationService',
  path: '/recommendation-service',
  sectionTitleKey: 'Heading.Community',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

// Analytics

const retentionFeature: Feature<CreationsFeatureSettings> = {
  key: 'retention',
  nameKey: analyticsRetentionNavigationItem.title.key,
  path: '/analytics/retention',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const engagementFeature: Feature<CreationsFeatureSettings> = {
  key: 'engagement',
  nameKey: analyticsEngagementNavigationItem.title.key,
  path: '/analytics/engagement',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const userAcquisitionFeature: Feature<CreationsFeatureSettings> = {
  key: 'userAcquisition',
  nameKey: analyticsUserAcquisitionNavigationItem.title.key,
  path: '/analytics/acquisition',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const audienceFeature: Feature<CreationsFeatureSettings> = {
  key: 'audience',
  nameKey: analyticsAudienceNavigationItem.title.key,
  path: '/analytics/audience',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const recommendedEventsEconomyFeature: Feature<CreationsFeatureSettings> = {
  key: 'economy',
  nameKey: analyticsRecommendedEventsEconomyNavigationItem.title.key,
  path: '/analytics/economy',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const recommendedEventsFunnelsFeature: Feature<CreationsFeatureSettings> = {
  key: 'funnels',
  nameKey: analyticsRecommendedEventsFunnelsNavigationItem.title.key,
  path: '/analytics/funnels',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const journeysFeature: Feature<CreationsFeatureSettings> = {
  key: 'journeys',
  nameKey: analyticsRecommendedEventsJourneyNavigationItem.title.key,
  path: '/analytics/journeys',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.isJourneysEnabled && settings?.userCanViewAnalyticsForUniverse) ?? false,
};

const exploreModeFeature: Feature<CreationsFeatureSettings> = {
  key: 'explore',
  nameKey: analyticsExploreNavigationItem.title.key,
  path: '/analytics/explore',
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const selectEligibility: Feature<CreationsFeatureSettings> = {
  key: 'selectEligibility',
  nameKey: 'Title.SelectEligibility',
  path: '/analytics/select-eligibility',
  sectionTitleKey: 'Title.SelectEligibility',
  isEnabledOnSettings: () => false,
};

const remoteConfigsFeature: Feature<CreationsFeatureSettings> = {
  key: 'remoteConfigs',
  nameKey: analyticsConfigsNavigationItem.title.key,
  path: '/configs',
  subPath: '/configs/history',
  altMatchPaths: ['/configs/config-create'],
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure ?? false) || (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const experimentsFeature: Feature<CreationsFeatureSettings> = {
  key: 'experiments',
  nameKey: analyticsExperimentsNavigationItem.title.key,
  path: '/experiments',
  altMatchPaths: ['/experiments/experiment-create', /\/experiments\/[^/]+\/experiment-details$/],
  sectionTitleKey: 'Heading.Analytics',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure ?? false) || (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const alertsFeature: Feature<CreationsFeatureSettings> = {
  key: 'alerts',
  nameKey: analyticsAlertsNavigationItem.title.key,
  path: analyticsAlertsNavigationItem.path,
  altMatchPaths: ['/alerts/create', /\/alerts\/[^/]+\/configure$/],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanManageAnalyticsAlertForUniverse ?? false,
};

// Monetization
const monetizationOverviewFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationOverview',
  nameKey: 'Heading.Overview',
  path: '/monetization/overview',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const monetizationManagedPricingFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationManagedPricing',
  nameKey: 'Heading.ManagedPricing',
  path: '/monetization/managed-pricing',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (((settings?.permissions?.canMonetize ?? false) ||
      (settings?.permissions?.canViewAnalytics ?? false)) &&
      settings?.isManagedPricingEnabled) ??
    false,
};

const monetizationPersonalizedShopFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationPersonalizedShop',
  nameKey: 'Heading.PersonalizedShop',
  path: '/monetization/shop',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.permissions?.canMonetize || settings?.permissions?.canViewAnalytics) ?? false,
};

const monetizationDeveloperProductsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationDevProduct',
  nameKey: analyticsItemMonetizationDeveloperProductsNavigationItem.title.key,
  path: '/monetization/developer-products',
  subPath: '/monetization/developer-products/external-purchase-settings',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.permissions?.canMonetize ?? false) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const monetizationGamePassesFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationGamePasses',
  nameKey: analyticsItemMonetizationPassesNavigationItem.title.key,
  path: '/monetization/passes',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.permissions?.canMonetize ?? false) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const monetizationAvatarItemsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationAvatarItems',
  nameKey: analyticsItemMonetizationAvatarItemsNavigationItem.title.key,
  path: '/monetization/avatar-items',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.permissions?.canMonetize ?? false) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const monetizationImmersiveAdsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationImmersiveAds',
  nameKey: analyticsImmersiveAdsNavigationItem.title.key,
  path: '/monetization/immersive-ads',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure ?? false) || (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const monetizationSubscriptionsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationExperienceSubscriptions',
  nameKey: analyticsSubscriptionsNavigationItem.title.key,
  path: '/monetization/subscriptions',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.permissions?.canMonetize ?? false) ||
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const monetizationCommerceFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationCommerce',
  nameKey: 'Heading.Commerce',
  path: '/monetization/commerce',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) => settings?.canConfigure ?? false,
};

const monetizationCreatorRewardsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationCreatorRewards',
  nameKey: analyticsExperienceCreatorRewardsNavigationItem.title.key,
  path: '/monetization/creator-rewards',
  sectionTitleKey: 'Heading.CreatorRewards',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};
const monetizationBountyPayoutsFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationBountyPayouts',
  nameKey: analyticsBountyPayoutsNavigationItem.title.key,
  path: '/monetization/roblox-plus',
  sectionTitleKey: 'Heading.Monetization',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const monetizationAvatarCreationTokensFeature: Feature<CreationsFeatureSettings> = {
  key: 'monetizationAvatarCreationTokens',
  nameKey: analyticsAvatarCreationTokensNavigationItem.title.key,
  path: '/monetization/avatar-creation-tokens',
  sectionTitleKey: 'Heading.Monetization',
};

// Advertisements
const sponsorLink: Feature<CreationsFeatureSettings> = {
  getExternalPath: getSponsorExperienceUrl,
  key: 'sponsor',
  nameKey: 'Heading.Sponsor',
  path: '',
  sectionTitleKey: 'Heading.Advertisements',
  // Its Ads Manager link needs the universe id.
  isEnabledOnSettings: (settings) =>
    process.env.buildTarget !== 'luobu' &&
    (settings?.canConfigure ?? false) &&
    (settings?.hasValidUniverseId ?? false),
};

// Realtime Monitoring

const performanceFeature: Feature<CreationsFeatureSettings> = {
  key: 'performance',
  nameKey: analyticsPerformanceNavigationItem.title.key,
  path: '/analytics/performance',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const crashesFeature: Feature<CreationsFeatureSettings> = {
  key: 'crashes',
  nameKey: analyticsCrashesNavigationItem.title.key,
  path: analyticsCrashesNavigationItem.path,
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const errorReportFeature: Feature<CreationsFeatureSettings> = {
  key: 'errorReport',
  nameKey: analyticsErrorReportNavigationItem.title.key,
  path: '/analytics/errors',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const memoryStoresFeature: Feature<CreationsFeatureSettings> = {
  key: 'memoryStores',
  nameKey: analyticsMemoryStoresNavigationItem.title.key,
  path: '/analytics/memory-stores',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const queueServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'queueService',
  nameKey: analyticsQueueServiceNavigationItem.title.key,
  displayName: 'Queue service',
  path: analyticsQueueServiceNavigationItem.path,
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canViewMonitoringNavigation && settings?.isQueueServiceAnalyticsEnabled) ?? false,
};

const speechToTextFeature: Feature<CreationsFeatureSettings> = {
  key: 'speechToText',
  nameKey: analyticsSpeechToTextNavigationItem.title.key,
  path: '/analytics/speech-to-text',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const textToSpeechFeature: Feature<CreationsFeatureSettings> = {
  key: 'textToSpeech',
  nameKey: analyticsTextToSpeechNavigationItem.title.key,
  path: '/analytics/text-to-speech',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const dataStoresFeature: Feature<CreationsFeatureSettings> = {
  key: 'dataStores',
  nameKey: analyticsDataStoresNavigationItem.title.key,
  path: '/analytics/data-stores',
  query: { activeTab: 'Dashboard' },
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const httpServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'httpServicce',
  nameKey: analyticsHttpServiceNavigationItem.title.key,
  path: '/analytics/http-service',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const messagingServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'messagingService',
  nameKey: analyticsMessagingServiceNavigationItem.title.key,
  path: '/analytics/messaging-service',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const videoServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'videoService',
  nameKey: analyticsVideoServiceNavigationItem.title.key,
  path: '/analytics/video-service',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

const badgeServiceFeature: Feature<CreationsFeatureSettings> = {
  key: 'badgeService',
  nameKey: analyticsBadgeServiceNavigationItem.title.key,
  path: analyticsBadgeServiceNavigationItem.path,
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canViewMonitoringNavigation && settings?.isBadgeServiceAnalyticsEnabled) ?? false,
};

const generativeAIFeature: Feature<CreationsFeatureSettings> = {
  key: 'generativeAI',
  nameKey: analyticsGenerativeAINavigationItem.title.key,
  path: '/analytics/generative-ai',
  sectionTitleKey: 'Heading.RealtimeMonitoring',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.canViewMonitoringNavigation ?? false,
};

// Safety
const safetyOverviewFeature: Feature<CreationsFeatureSettings> = {
  key: 'safety',
  nameKey: 'Heading.Overview',
  path: '/safety/overview',
  sectionTitleKey: 'Heading.Safety',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

// This nav entry links to /safety/bans, but the sidebar label is Heading.Moderation (same
// Navigation namespace as the page header). The path stays /safety/bans. Anti-cheat has its own
// entry, so this one isn't highlighted on the anti-cheat page.
const bansFeature: Feature<CreationsFeatureSettings> = {
  key: 'bans',
  nameKey: 'Heading.Moderation',
  path: '/safety/bans',
  subPath: '/safety/bans/add',
  sectionTitleKey: 'Heading.Safety',
};

// The page is an analytics-only trust level breakdown, so it follows analytics access.
const antiCheatFeature: Feature<CreationsFeatureSettings> = {
  key: 'antiCheat',
  nameKey: 'Heading.AntiCheat',
  path: '/safety/anti-cheat',
  sectionTitleKey: 'Heading.Safety',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.isEnhancedAntiCheatEnabled ?? false) &&
    (settings?.userCanViewAnalyticsForUniverse ?? false),
};

const safetyCollaboratorsFeature: Feature<CreationsFeatureSettings> = {
  key: 'safetyCollaborators',
  nameKey: 'Tab.Collaborators',
  path: '/safety/collaborators',
  sectionTitleKey: 'Heading.Safety',
};

// CTS lets in only people with Edit on the game, on group-owned and user-owned games alike.
const issuesAndAppealsFeature: Feature<CreationsFeatureSettings> = {
  key: 'issuesAndAppeals',
  nameKey: 'Heading.IssuesAndAppeals',
  path: '/safety/issues-and-appeals',
  altMatchPaths: [/\/safety\/issues-and-appeals\/[^/]+$/],
  sectionTitleKey: 'Heading.Safety',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.isGameAppealsEnabled ?? false) && (settings?.canEditGame ?? false),
};

// Shared navigation categories

// Settings
const topLevelSettingsFeature: Feature<CreationsFeatureSettings> = {
  key: 'settings',
  nameKey: 'Heading.PublishSettings',
  subFeatures: [publishingFeature, gameDetailsFeature, contentRatingFeature],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.canConfigure ?? false) &&
    (topLevelSettingsFeature.subFeatures
      ? isSomeSubFeaturesEnabled(topLevelSettingsFeature.subFeatures, settings)
      : false),
};

// Configure
const chatCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'chat',
  nameKey: 'Heading.Chat',
  path: '/chat',
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    (settings?.isPresetChatEnabled && settings?.canConfigure) || false,
};

const configureCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'configureCategory',
  nameKey: 'Heading.Configure',
  subFeatures: [
    placesFeature,
    chatCategoryFeature,
    environmentsFeature,
    matchmakingFeature,
    serverManagementFeature,
    computeFunctionsFeature,
    assetPermissionsFeature,
    remoteConfigsFeature,
    experimentsFeature,
    alertsFeature,
    secretsFeature,
    webhooksFeature,
    dataStoresManagerFeature,
    leaderboardFeature,
    extendedServicesUnlockFeature,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    configureCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(configureCategoryFeature.subFeatures, settings)
      : false,
};

// Observability — shown when Client Sessions or Data captures is enabled and a child is available.
const observabilityCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'observabilityCategory',
  nameKey: 'Heading.Observability',
  displayName: 'Observability',
  subFeatures: [
    clientSessionsFeature,
    observabilityServerManagementFeature,
    observabilityDataCapturesFeature,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    ((settings?.isClientSessionsEnabled ?? false) ||
      (settings?.isObservabilityDataCapturesEnabled ?? false)) &&
    (observabilityCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(observabilityCategoryFeature.subFeatures, settings)
      : false),
};

// Analytics
const analyticsFeature: Feature<CreationsFeatureSettings> = {
  key: 'analyticsCategory',
  nameKey: 'Heading.Analytics',
  subFeatures: [
    retentionFeature,
    engagementFeature,
    userAcquisitionFeature,
    audienceFeature,
    recommendedEventsEconomyFeature,
    recommendedEventsFunnelsFeature,
    journeysFeature,
    exploreModeFeature,
    selectEligibility,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    analyticsFeature.subFeatures
      ? isSomeSubFeaturesEnabled(analyticsFeature.subFeatures, settings)
      : false,
};

// Custom Dashboards

const customDashboardsManageFeature: Feature<CreationsFeatureSettings> = {
  key: 'customDashboardsManage',
  nameKey: 'Label.ManageAll',
  path: analyticsCustomDashboardsManageNavigationItem.path,
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    settings?.userCanViewAnalyticsForUniverse ?? false,
};

const customDashboardsCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'customDashboardsCategory',
  nameKey: 'Heading.CustomDashboards',
  displayName: 'Custom Dashboards',
  subFeatures: [customDashboardsManageFeature],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    customDashboardsCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(customDashboardsCategoryFeature.subFeatures, settings)
      : false,
};

// Monetization
const monetizationFeatureCategory: Feature<CreationsFeatureSettings> = {
  key: 'monetizationCategory',
  nameKey: 'Heading.Monetization',
  subFeatures: [
    monetizationOverviewFeature,
    monetizationPersonalizedShopFeature,
    monetizationManagedPricingFeature,
    monetizationDeveloperProductsFeature,
    monetizationGamePassesFeature,
    monetizationAvatarItemsFeature,
    monetizationCommerceFeature,
    monetizationImmersiveAdsFeature,
    monetizationSubscriptionsFeature,
    monetizationBountyPayoutsFeature,
    monetizationCreatorRewardsFeature,
    monetizationAvatarCreationTokensFeature,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    monetizationFeatureCategory.subFeatures
      ? isSomeSubFeaturesEnabled(monetizationFeatureCategory.subFeatures, settings)
      : false,
};

// Monitoring
const monitorCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'monitorCategory',
  nameKey: 'Heading.Monitoring',
  subFeatures: [
    performanceFeature,
    errorReportFeature,
    crashesFeature,
    memoryStoresFeature,
    queueServiceFeature,
    speechToTextFeature,
    textToSpeechFeature,
    dataStoresFeature,
    httpServiceFeature,
    messagingServiceFeature,
    videoServiceFeature,
    badgeServiceFeature,
    generativeAIFeature,
  ],
  isEnabledOnSettings: (settings) =>
    monitorCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(monitorCategoryFeature.subFeatures, settings)
      : false,
};

// Audience
const audienceCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'audienceCategory',
  nameKey: 'Heading.Audience',
  subFeatures: [
    feedbackFeature,
    playerSupportFeature,
    communicationSettingsFeature,
    localizationFeature,
    gameJoinFeature,
  ],
  isEnabledOnSettings: (settings) =>
    audienceCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(audienceCategoryFeature.subFeatures, settings)
      : false,
};

// Referral Rewards
const referralRewardsFeature: Feature<CreationsFeatureSettings> = {
  key: 'referralRewardDetails',
  nameKey: 'Heading.ReferralRewards',
  path: '/referral-reward-details',
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

// Engagement
const badgesFeature: Feature<CreationsFeatureSettings> = {
  key: 'badges',
  nameKey: 'Label.Badges',
  path: '/associated-items',
  query: { activeTab: Item.Badge },
  sectionTitleKey: 'Heading.Content',
  isEnabledOnSettings: (settings) =>
    process.env.buildTarget !== 'luobu' && (settings?.canConfigure ?? false),
};

const engagementCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'engagementCategory',
  nameKey: 'Heading.Engagement',
  subFeatures: [
    eventsAndUpdatesFeature,
    socialLinkFeature,
    notificationsFeature,
    badgesFeature,
    referralRewardsFeature,
    recommendationServiceFeature,
  ],
  isEnabledOnSettings: (settings) =>
    engagementCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(engagementCategoryFeature.subFeatures, settings)
      : false,
};

// Safety
const safetyFeature: Feature<CreationsFeatureSettings> = {
  key: 'safetyCategory',
  nameKey: 'Heading.Safety',
  subFeatures: [
    safetyOverviewFeature,
    bansFeature,
    antiCheatFeature,
    safetyCollaboratorsFeature,
    issuesAndAppealsFeature,
  ],
  isEnabledOnSettings: (settings?: CreationsFeatureSettings) =>
    safetyFeature.subFeatures
      ? isSomeSubFeaturesEnabled(safetyFeature.subFeatures, settings)
      : false,
};

// Promotion
const promotionCategoryFeature: Feature<CreationsFeatureSettings> = {
  key: 'promotionCategory',
  nameKey: 'Heading.Promotion',
  subFeatures: [sponsorLink],
  isEnabledOnSettings: (settings) =>
    promotionCategoryFeature.subFeatures
      ? isSomeSubFeaturesEnabled(promotionCategoryFeature.subFeatures, settings)
      : false,
};

// Keep the current layout intact while the reordered layout is being developed.
const currentCreationsFeatures: Feature<CreationsFeatureSettings>[] = [
  overviewFeature,
  topLevelSettingsFeature,
  configureCategoryFeature,
  observabilityCategoryFeature,
  analyticsFeature,
  customDashboardsCategoryFeature,
  monetizationFeatureCategory,
  monitorCategoryFeature,
  activityFeedFeature,
  audienceCategoryFeature,
  engagementCategoryFeature,
  safetyFeature,
  promotionCategoryFeature,
];

const reorderedCreationsFeatures = buildNavigationLayout(
  currentCreationsFeatures,
  creationsNavigationLayout,
);

// addFeature prefixes child paths in place, so each layout needs its own tree.
const cloneFeature = (
  feature: Feature<CreationsFeatureSettings>,
): Feature<CreationsFeatureSettings> => ({
  ...feature,
  ...(feature.subFeatures && { subFeatures: feature.subFeatures.map(cloneFeature) }),
});

const createFeatureManager = (features: Feature<CreationsFeatureSettings>[]) => {
  const manager = new NavigationFeatureManager<CreationsFeatureSettings>(
    '/dashboard/creations/experiences/[id]',
  );
  features.forEach((feature) => manager.addFeature(cloneFeature(feature)));
  return manager;
};

export const creationsFeatureManager = createFeatureManager(currentCreationsFeatures);
export const reorderedCreationsFeatureManager = createFeatureManager(reorderedCreationsFeatures);

export default creationsFeatureManager;
