import type { FunctionComponent } from 'react';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { withTranslation } from '@rbx/intl';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { AnnotationType, RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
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
  chartConfigQueueServiceBytes,
  controlledSubcontextConfigQueueServiceConsumerLag,
  controlledSubcontextConfigQueueServiceDeliveryFailures,
  controlledSubcontextConfigQueueServiceRequests,
} from './queueServiceChartConfigs';

const queueServiceTimeRangeOptions = {
  type: 'dateRange',
  supportedRanges: [
    RAQIV2DateRangeType.Last1Hour,
    RAQIV2DateRangeType.Last1Day,
    RAQIV2DateRangeType.Last7Days,
    RAQIV2DateRangeType.Last28Days,
    RAQIV2DateRangeType.Custom,
  ],
  defaultRange: RAQIV2DateRangeType.Last1Day,
  maxRangeDays: CLOUD_SERVICES_METRIC_RETENTION_DAYS,
  maxStartDateOffsetDays: CLOUD_SERVICES_METRIC_RETENTION_DAYS,
} as const satisfies AnalyticsPageConfigDateOptions;

const queueServiceSurfaceAnnotationOptions = {
  supportedAnnotationTypes: [
    AnnotationType.PlaceIcon,
    AnnotationType.PlaceThumbnail,
    AnnotationType.PlaceVideo,
    AnnotationType.PlaceVersion,
    AnnotationType.LiveEvent,
    AnnotationType.ConfigVersion,
    AnnotationType.Announcement,
  ],
  defaultAnnotationTypes: [],
  showAnnotationsControl: false,
} as const satisfies AnalyticsPageConfigAnnotationOptions;

const queueServicePageConfig = {
  mode: CreatorAnalyticsPageMode.Untabbed,
  debugPageName: 'QueueService',
  docLinks: [],
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  title: translationKey('Heading.QueueService', TranslationNamespace.Navigation),
  description: {
    standard: translationKey(
      'Description.QueueServiceObservability',
      TranslationNamespace.CloudServices,
    ),
  },
  timeRangeOptions: queueServiceTimeRangeOptions,
  surfaceAnnotationOptions: queueServiceSurfaceAnnotationOptions,
  granularity: {
    options: [
      RAQIV2MetricGranularity.HalfHour,
      RAQIV2MetricGranularity.OneHour,
      RAQIV2MetricGranularity.OneDay,
      RAQIV2MetricGranularity.OneMinute,
    ],
    constraints: {
      [RAQIV2MetricGranularity.OneMinute]: [
        { type: 'duration', maxDurationMs: 24 * 60 * 60 * 1000 },
      ],
    },
  },
  filterDimensions: [],
  defaultFilters: [],
  breakdownDimensions: [],
  body: [
    {
      type: RAQIV2SpecialLayoutType.FullWidthLayout,
      items: [controlledSubcontextConfigQueueServiceRequests, chartConfigQueueServiceBytes],
    },
    {
      type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
      stackOnCompact: true,
      items: [
        controlledSubcontextConfigQueueServiceDeliveryFailures,
        controlledSubcontextConfigQueueServiceConsumerLag,
      ],
    },
  ],
  hideHeroDivider: false,
} as const satisfies CreatorAnalyticsUntabbedPageConfig;

const QueueServiceAnalyticsContainer: FunctionComponent = () => {
  return <CreatorAnalyticsLayout config={queueServicePageConfig} />;
};

export default withTranslation(QueueServiceAnalyticsContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.CloudServices,
  TranslationNamespace.Navigation,
]);
