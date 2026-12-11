import type { FunctionComponent } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { withTranslation } from '@rbx/intl';
import type { PendingHtmlTextResolver } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { AnalyticsDocLink } from '@modules/charts-generic/types/AnalyticsDocLink';
import { AnnotationType, RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import RAQIV2FilterRenderPosition from '@modules/experience-analytics-shared/types/RAQIV2FilterRenderPosition';
import type {
  AnalyticsPageConfigAnnotationOptions,
  AnalyticsPageConfigDateOptions,
  CreatorAnalyticsUntabbedPageConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { CreatorAnalyticsPageMode } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CLOUD_SERVICES_METRIC_RETENTION_DAYS } from '../constants/cloudServicesDateRange';
import {
  chartConfigBadgeServiceErrorsByApiAndStatus,
  chartConfigBadgeServiceRequestsByApi,
  chartConfigBadgeServiceRequestsByApiAndStatus,
  chartConfigBadgeServiceRequestsByStatus,
} from './badgeServiceChartConfigs';

const badgeServiceDocLink: AnalyticsDocLink = '/docs/production/publishing/badge-observability';

export const badgeServiceDescription: PendingHtmlTextResolver = (
  { tPendingHtmlTranslation },
  tags,
  args,
) =>
  tPendingHtmlTranslation(
    'Monitor BadgeService requests made by your experience, broken down by API, status, source, and place. {linkStart}View documentation{linkEnd}',
    'Subtitle of the Badge Service monitoring page. BadgeService is the name of a Roblox engine service and should not be translated. {linkStart} and {linkEnd} wrap a link to the badge observability documentation.',
    translationKey('Description.BadgeServiceObservabilityV2', TranslationNamespace.Analytics),
    tags,
    args,
  );

export const badgeServiceAnalyticsConfig: CreatorAnalyticsUntabbedPageConfig = {
  mode: CreatorAnalyticsPageMode.Untabbed,
  debugPageName: 'BadgeService',
  docLinks: [badgeServiceDocLink],
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  title: translationKey('Heading.BadgeService', TranslationNamespace.Analytics),
  description: {
    standard: badgeServiceDescription,
  },
  timeRangeOptions: {
    type: 'dateRange',
    supportedRanges: [
      RAQIV2DateRangeType.Last1Hour,
      RAQIV2DateRangeType.Last1Day,
      RAQIV2DateRangeType.Last7Days,
      RAQIV2DateRangeType.Custom,
    ],
    defaultRange: RAQIV2DateRangeType.Last1Day,
    maxRangeDays: CLOUD_SERVICES_METRIC_RETENTION_DAYS,
    maxStartDateOffsetDays: CLOUD_SERVICES_METRIC_RETENTION_DAYS,
  } as const satisfies AnalyticsPageConfigDateOptions,
  surfaceAnnotationOptions: {
    supportedAnnotationTypes: [
      AnnotationType.PlaceIcon,
      AnnotationType.PlaceThumbnail,
      AnnotationType.PlaceVideo,
      AnnotationType.PlaceVersion,
      AnnotationType.ConfigVersion,
      AnnotationType.Announcement,
    ],
    defaultAnnotationTypes: [],
    showAnnotationsControl: false,
  } as const satisfies AnalyticsPageConfigAnnotationOptions,
  granularity: {
    options: [
      RAQIV2MetricGranularity.HalfHour,
      RAQIV2MetricGranularity.OneHour,
      RAQIV2MetricGranularity.OneDay,
      RAQIV2MetricGranularity.OneMinute,
    ],
  },
  filterDimensions: [
    RAQIV2Dimension.Place,
    RAQIV2Dimension.BadgeApi,
    RAQIV2Dimension.BadgeStatus,
    RAQIV2Dimension.BadgeSource,
  ],
  filterPositionOverrides: {
    [RAQIV2Dimension.Place]: RAQIV2FilterRenderPosition.FilterDrawer,
    [RAQIV2Dimension.BadgeSource]: RAQIV2FilterRenderPosition.Controls,
  },
  breakdownDimensions: [],
  body: [
    {
      type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
      items: [
        chartConfigBadgeServiceRequestsByApi,
        chartConfigBadgeServiceRequestsByStatus,
        chartConfigBadgeServiceRequestsByApiAndStatus,
        chartConfigBadgeServiceErrorsByApiAndStatus,
      ],
    },
  ],
  hideHeroDivider: false,
};

const BadgeServiceAnalyticsContainer: FunctionComponent = () => {
  return <CreatorAnalyticsLayout config={badgeServiceAnalyticsConfig} />;
};

export default withTranslation(BadgeServiceAnalyticsContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.CloudServices,
]);
