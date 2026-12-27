import type { NavigationLayoutEntry } from '../utils/buildNavigationLayout';

// Source: Creator Hub IA comparison sheet, "Donald" tab, December 3rd Release (columns D-F).
// Move entries to change order or grouping. Strings reference existing feature keys;
// objects define groups. Routes, badges, queries and permissions stay in the manager.
// Every group key must be unique. Flag-gated destinations the sheet omits keep their
// current-layout position so they stay reachable when their flag is on.
export const creationsNavigationLayout: readonly NavigationLayoutEntry[] = [
  'overview',
  {
    key: 'settings',
    children: ['publishing', 'gameDetails', 'contentRating'],
  },
  {
    key: 'configureCategory',
    children: [
      'places',
      'chat',
      'communication-settings',
      'environments',
      'matchmaking',
      'computeFunctions',
      'permissions',
      'remoteConfigs',
      'experiments',
      'alerts',
      'secrets',
      'webhooks',
      'dataStoresManager',
      'leaderboard',
      'extendedServicesUnlock',
    ],
  },
  {
    key: 'analyticsCategory',
    children: [
      'retention',
      'engagement',
      'userAcquisition',
      'audience',
      'economy',
      'funnels',
      'journeys',
      'explore',
      'selectEligibility',
    ],
  },
  {
    key: 'customDashboardsCategory',
    // Pinned dashboards are inserted here at runtime, after Manage all.
    children: ['customDashboardsManage'],
  },
  {
    key: 'monetizationCategory',
    children: [
      'monetizationOverview',
      'monetizationPersonalizedShop',
      'monetizationManagedPricing',
      'monetizationDevProduct',
      'monetizationGamePasses',
      'monetizationAvatarItems',
      'monetizationCommerce',
      'monetizationImmersiveAds',
      'monetizationExperienceSubscriptions',
      'monetizationBountyPayouts',
      'monetizationCreatorRewards',
      'monetizationAvatarCreationTokens',
    ],
  },
  {
    key: 'monitorCategory',
    children: [
      'performance',
      'errorReport',
      'crashes',
      {
        key: 'observabilityCategory',
        children: [
          'clientSessions',
          // These routes are mutually exclusive under the Client Sessions flag.
          'serverManagement',
          'observabilityServerManagement',
          'observabilityDataCaptures',
        ],
      },
      {
        key: 'monitorServices',
        nameKey: 'Heading.Services',
        children: [
          'dataStores',
          'memoryStores',
          'queueService',
          'speechToText',
          'textToSpeech',
          'httpServicce',
          'messagingService',
          'videoService',
          'badgeService',
          'generativeAI',
        ],
      },
    ],
  },
  'activityFeed',
  {
    key: 'audienceCategory',
    children: ['feedback', 'playerSupport', 'localization', 'gameJoin'],
  },
  {
    key: 'engagementCategory',
    children: [
      'eventsAndUpdates',
      'socialLinks',
      'notifications',
      'badges',
      'referralRewardDetails',
      'recommendationService',
    ],
  },
  {
    key: 'safetyCategory',
    children: ['safety', 'bans', 'antiCheat', 'safetyCollaborators', 'issuesAndAppeals'],
  },
  {
    key: 'promotionCategory',
    children: ['sponsor'],
  },
];
