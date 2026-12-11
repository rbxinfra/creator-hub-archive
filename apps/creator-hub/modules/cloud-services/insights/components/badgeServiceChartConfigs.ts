import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-analytics/configured';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// Every non-success value of `dim_badge-status.yml`. A status the engine adds later needs adding here.
export const badgeServiceErrorStatuses = [
  'NotRunningOnServer',
  'NonLocalPlayerQuery',
  'UserNotInGame',
  'InvalidBadgeId',
  'InvalidBadgeIds',
  'TooManyBadgeIds',
  'InvalidUserId',
  'Forbidden',
  'TooManyRequests',
  'InternalError',
];

export const chartConfigBadgeServiceRequestsByApi = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey('Title.BadgeServiceRequestsByApi', TranslationNamespace.CloudServices),
  definitionTooltipKey: translationKey(
    'Description.BadgeServiceRequestsByApi',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.BadgeServiceRequests,
  overrides: { breakdown: { override: [RAQIV2Dimension.BadgeApi] } },
  chartType: ChartType.Spline,
  hideTotalSeriesInChart: true,
  keepTitleOnDashboardTile: true,
} as const satisfies ChartConfig;

export const chartConfigBadgeServiceRequestsByStatus = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.BadgeServiceRequestsByStatus',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.BadgeServiceRequestsByStatus',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.BadgeServiceRequests,
  overrides: { breakdown: { override: [RAQIV2Dimension.BadgeStatus] } },
  chartType: ChartType.Spline,
  hideTotalSeriesInChart: true,
  keepTitleOnDashboardTile: true,
} as const satisfies ChartConfig;

export const chartConfigBadgeServiceRequestsByApiAndStatus = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.BadgeServiceRequestsByApiAndStatus',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.BadgeServiceRequestsByApiAndStatus',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.BadgeServiceRequests,
  overrides: {
    breakdown: { override: [RAQIV2Dimension.BadgeApi, RAQIV2Dimension.BadgeStatus] },
  },
  chartType: ChartType.Spline,
  hideTotalSeriesInChart: true,
  keepTitleOnDashboardTile: true,
} as const satisfies ChartConfig;

export const chartConfigBadgeServiceErrorsByApiAndStatus = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.BadgeServiceErrorsByApiAndStatus',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.BadgeServiceErrorsByApiAndStatus',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.BadgeServiceRequests,
  overrides: {
    filter: {
      intersect: [{ dimension: RAQIV2Dimension.BadgeStatus, values: badgeServiceErrorStatuses }],
    },
    breakdown: { override: [RAQIV2Dimension.BadgeApi, RAQIV2Dimension.BadgeStatus] },
  },
  chartType: ChartType.Spline,
  hideTotalSeriesInChart: true,
  keepTitleOnDashboardTile: true,
} as const satisfies ChartConfig;
