import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import type { NavigationLayoutEntry } from '../utils/buildNavigationLayout';

// Source: proposed Creator Hub navigation layout, November 5, 2026.
// Move entries to change order or grouping. Strings reference existing feature keys;
// objects define groups. Routes, badges, queries and permissions stay in the manager.
// Every group key must be unique, including each category's independent More group.
// Destinations outside the proposal are intentionally absent from this sidebar;
// their page routes and the flag-off sidebar remain available.
export const creationsNavigationLayout: readonly NavigationLayoutEntry[] = [
  'overview',
  {
    key: 'settings',
    nameKey: 'Title.Publish',
    children: ['publishing', 'gameDetails', 'contentRating', 'gameJoin'],
  },
  {
    key: 'teamAndAccessCategory',
    nameKey: 'Heading.TeamAndAccess',
    children: ['permissions', 'activityFeed'],
  },
  {
    key: 'configureCategory',
    children: [
      'places',
      'remoteConfigs',
      {
        key: 'matchmaking',
        nameTranslation: {
          namespace: TranslationNamespace.Matchmaking,
          key: 'Heading.Matchmaking',
        },
      },
      'chat',
      // Chat owns communication settings when enabled; retain the legacy link otherwise.
      'communication-settings',
      {
        key: 'configureMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'experiments',
          'secrets',
          'computeFunctions',
          'webhooks',
          'leaderboard',
          'extendedServicesUnlock',
        ],
      },
    ],
  },
  {
    key: 'analyticsCategory',
    nameKey: 'Heading.Analyze',
    children: [
      'explore',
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
      'monetizationGamePasses',
      'monetizationDevProduct',
      'monetizationManagedPricing',
      'monetizationPersonalizedShop',
      'monetizationCreatorRewards',
      {
        key: 'monetizationMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          { key: 'monetizationAvatarItems', nameKey: 'Heading.AvatarItemCommissions' },
          'monetizationCommerce',
          { key: 'monetizationImmersiveAds', nameKey: 'Heading.AdRevenue' },
          'monetizationExperienceSubscriptions',
          // The sheet's Roblox Plus destination uses the existing payout route.
          'monetizationBountyPayouts',
          'monetizationAvatarCreationTokens',
        ],
      },
    ],
  },
  {
    key: 'monitorCategory',
    nameKey: 'Heading.Operate',
    children: [
      // These routes are mutually exclusive under the Client Sessions flag.
      'serverManagement',
      'observabilityServerManagement',
      'performance',
      'errorReport',
      'crashes',
      'alerts',
      {
        key: 'operateMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'clientSessions',
          'dataStores',
          'memoryStores',
          'speechToText',
          'textToSpeech',
          'httpServicce', // Existing feature key spelling; the route is unchanged.
          'messagingService',
          'videoService',
          'generativeAI',
        ],
      },
    ],
  },
  {
    key: 'playersCategory',
    nameKey: 'Heading.Players',
    children: [
      'feedback',
      'eventsAndUpdates',
      'localization',
      'badges',
      {
        key: 'playersMore',
        nameTranslation: { namespace: TranslationNamespace.Controls, key: 'Action.More' },
        children: [
          'playerSupport',
          'notifications',
          'referralRewardDetails',
          'recommendationService',
        ],
      },
    ],
  },
  {
    key: 'safetyCategory',
    children: ['safety', 'bans', 'antiCheat'],
  },
  {
    key: 'promotionCategory',
    children: ['sponsor'],
  },
];
