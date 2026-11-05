import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import type { NavigationLayoutEntry } from '../utils/buildNavigationLayout';

// Source: Creator_Hub_IA_Comparison, "L2 - IA Side by Side", November 3, 2026.
// Move entries to change order or grouping. Strings reference existing feature keys;
// objects define groups. Routes, badges, queries and permissions stay in the manager.
// Every group key must be unique, including each category's independent More group.
export const creationsNavigationLayout: readonly NavigationLayoutEntry[] = [
  'overview',
  {
    key: 'settings',
    nameKey: 'Title.Publish',
    children: ['publishing', 'gameDetails', 'contentRating'],
  },
  {
    key: 'configureCategory',
    children: [
      'places',
      'permissions',
      'chat',
      'matchmaking',
      {
        key: 'configureMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'remoteConfigs',
          'experiments',
          'alerts',
          'secrets',
          'webhooks',
          'dataStoresManager',
          'leaderboard',
          'extendedServicesUnlock',
          // Existing destinations omitted from the proposal remain accessible.
          'environments',
          'serverManagement',
        ],
      },
    ],
  },
  {
    key: 'analyticsCategory',
    nameKey: 'Heading.Analyze',
    children: [
      'retention',
      'engagement',
      'userAcquisition',
      {
        key: 'analyticsMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'audience',
          'economy',
          'funnels',
          'explore',
          'journeys',
          'selectEligibility',
          { key: 'customDashboardsManage', nameKey: 'Heading.CustomDashboards' },
        ],
      },
      // Pinned dashboards are inserted here at runtime, after More.
    ],
  },
  {
    key: 'monetizationCategory',
    nameKey: 'Heading.Monetize',
    children: [
      'monetizationOverview',
      'monetizationPersonalizedShop',
      'monetizationManagedPricing',
      {
        key: 'inGameProductsCategory',
        nameKey: 'Heading.InGameProducts',
        children: ['monetizationDevProduct', 'monetizationGamePasses'],
      },
      'monetizationCreatorRewards',
      {
        key: 'monetizationMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'monetizationImmersiveAds',
          'monetizationCommerce',
          'monetizationAvatarItems',
          'monetizationAvatarCreationTokens',
          'monetizationExperienceSubscriptions',
          // The sheet's Roblox Plus destination uses the existing payout route.
          'monetizationBountyPayouts',
        ],
      },
    ],
  },
  {
    key: 'monitorCategory',
    nameKey: 'Heading.Monitor',
    children: [
      'performance',
      'errorReport',
      'crashes',
      {
        key: 'observabilityCategory',
        children: [
          { key: 'observabilityServerManagement', nameKey: 'Heading.Server' },
          'clientSessions',
          'observabilityDataCaptures',
          // Luau executions and Cloud clients have no feature definitions yet.
        ],
      },
      {
        key: 'cloudServicesCategory',
        nameKey: 'Heading.CloudServices',
        children: [
          'memoryStores',
          'speechToText',
          'textToSpeech',
          'dataStores',
          'httpServicce', // Existing feature key spelling; the route is unchanged.
          'messagingService',
          'videoService',
          'generativeAI',
          'queueService',
        ],
      },
    ],
  },
  {
    key: 'growCategory',
    nameKey: 'Heading.Grow',
    children: [
      'feedback',
      'playerSupport',
      'eventsAndUpdates',
      'socialLinks',
      'sponsor', // Existing Ads Manager link, including its external-link badge.
      {
        key: 'growMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'localization',
          'gameJoin',
          'referralRewardDetails',
          'recommendationService',
          'notifications',
          'badges',
          // Legacy communication settings remain available until Chat is enabled.
          'communication-settings',
        ],
      },
    ],
  },
  {
    key: 'safetyCategory',
    children: [
      'safety',
      'bans',
      'antiCheat',
      'safetyCollaborators',
      'issuesAndAppeals',
      'activityFeed',
    ],
  },
];
