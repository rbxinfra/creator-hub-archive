import type { NextRouter } from 'next/router';
import type AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { creatorHub } from '@modules/miscellaneous/urls';

type RouterQueryParams = AnalyticsQueryParams | 'id' | 'placeId' | 'jobId';

export type TUrlRedirectSetting = {
  oldUrl: string;
  getNewUrl: (query: NextRouter['query']) => string | null;
  preserveQueryParams: boolean;
  queryParamsToIgnore?: RouterQueryParams[];
};

const urlRedirectSettings: TUrlRedirectSetting[] = [
  {
    oldUrl: '/dashboard/creations/experiences/[id]/stats',
    getNewUrl: (query) => creatorHub.dashboard.getAnalyticsPerformanceClientUrl(Number(query.id)),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/analytics/monetization',
    getNewUrl: (query) => creatorHub.dashboard.getMonetizationOverviewUrl(Number(query.id)),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/associated-items',
    getNewUrl: (query) => {
      const universeId = Number(query.id);
      switch (query.activeTab) {
        case 'DeveloperProduct':
          return creatorHub.dashboard.getMonetizationDeveloperProductsUrl(universeId);
        case 'Pass':
          return creatorHub.dashboard.getMonetizationPassesUrl(universeId);
        case 'CatalogAsset':
          return creatorHub.dashboard.getMonetizationAvatarItemsUrl(universeId);
        case 'Subscription':
          return creatorHub.dashboard.getMonetizationSubscriptionsUrl(universeId);
        case undefined:
        default:
          // NOTE(shumingxu, 11/28/2023): don't redirect other items
          return null;
      }
    },
    preserveQueryParams: false,
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/analytics/immersive-ads',
    getNewUrl: (query) => creatorHub.dashboard.getMonetizationImmersiveAdsUrl(Number(query.id)),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/analytics/experience-subscriptions',
    getNewUrl: (query) => creatorHub.dashboard.getMonetizationSubscriptionsUrl(Number(query.id)),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/analytics/ai-chat',
    getNewUrl: (query) => creatorHub.dashboard.getAnalyticsAgentUrl(Number(query.id)),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/server-management',
    getNewUrl: (query) => creatorHub.dashboard.getServerManagementUrl(Number(query.id), true),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id'],
  },
  {
    oldUrl: '/dashboard/creations/experiences/[id]/server-management/[placeId]/servers',
    getNewUrl: (query) =>
      creatorHub.dashboard.getServerManagementServersUrl(
        Number(query.id),
        String(query.placeId),
        true,
      ),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id', 'placeId'],
  },
  {
    oldUrl:
      '/dashboard/creations/experiences/[id]/server-management/[placeId]/servers/[jobId]/details',
    getNewUrl: (query) =>
      creatorHub.dashboard.getServerManagementDetailsUrl(
        Number(query.id),
        String(query.placeId),
        String(query.jobId),
        true,
      ),
    preserveQueryParams: true,
    queryParamsToIgnore: ['id', 'placeId', 'jobId'],
  },
];

export default urlRedirectSettings;
