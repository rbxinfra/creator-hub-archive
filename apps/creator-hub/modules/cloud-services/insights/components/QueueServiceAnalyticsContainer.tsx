import type { FunctionComponent, ReactNode } from 'react';
import { useMemo } from 'react';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { withTranslation } from '@rbx/intl';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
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
import type { QueueServiceDashboardFilters } from './queueServiceChartConfigs';
import {
  chartConfigQueueServiceConsumedCommitRequests,
  chartConfigQueueServiceConsumedPollRequests,
  chartConfigQueueServiceConsumedPublishRequests,
  getBytesChartConfig,
  getConsumerLagChartConfig,
  getDeliveryFailuresChartConfig,
  getRequestsSubcontextConfig,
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

const getQueueServicePageConfig = (
  filters: QueueServiceDashboardFilters,
  filterBar: ReactNode,
): CreatorAnalyticsUntabbedPageConfig => ({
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
  preControlCharts: filterBar
    ? [
        {
          type: AnalyticsComponentType.NonGeneric,
          metrics: [],
          renderer: { type: 'isolated', render: () => filterBar },
        },
      ]
    : [],
  body: [
    {
      type: RAQIV2SpecialLayoutType.FullWidthLayout,
      items: [getRequestsSubcontextConfig(filters), getBytesChartConfig(filters)],
    },
    {
      type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
      stackOnCompact: true,
      items: [getDeliveryFailuresChartConfig(filters), getConsumerLagChartConfig(filters)],
    },
    {
      type: RAQIV2SpecialLayoutType.SectionTitle,
      titleKey: translationKey('Title.RequestTypeUsage', TranslationNamespace.CloudServices),
      description: [
        {
          key: translationKey(
            'Description.QueueServiceRequestTypeUsageSkipsFilters',
            TranslationNamespace.CloudServices,
          ),
        },
      ],
    },
    {
      type: RAQIV2SpecialLayoutType.FullWidthLayout,
      items: [chartConfigQueueServiceConsumedPublishRequests],
    },
    {
      type: RAQIV2SpecialLayoutType.FullWidthLayout,
      items: [chartConfigQueueServiceConsumedPollRequests],
    },
    {
      type: RAQIV2SpecialLayoutType.FullWidthLayout,
      items: [chartConfigQueueServiceConsumedCommitRequests],
    },
  ],
  hideHeroDivider: false,
});

type QueueServiceAnalyticsContainerProps = {
  filters?: QueueServiceDashboardFilters;
  /** Page-wide filter controls rendered above the date range controls. */
  filterBar?: ReactNode;
};

const NO_FILTERS: QueueServiceDashboardFilters = {};

const QueueServiceAnalyticsContainer: FunctionComponent<QueueServiceAnalyticsContainerProps> = ({
  filters = NO_FILTERS,
  filterBar,
}) => {
  const { queueName, consumerGroup } = filters;
  const config = useMemo(
    () => getQueueServicePageConfig({ queueName, consumerGroup }, filterBar),
    [consumerGroup, filterBar, queueName],
  );
  return <CreatorAnalyticsLayout config={config} />;
};

export default withTranslation(QueueServiceAnalyticsContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.CloudServices,
  TranslationNamespace.Navigation,
]);
