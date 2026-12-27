import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-analytics/configured';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { QueryFilter } from '@modules/clients/analytics/analyticsRAQIShared';
import type { RAQIV2SummarySpec } from '@modules/experience-analytics-shared/adapters/genericRAQIV2ChartSummaryAdapter';
import type { AnalyticsControlledSubcontextConfig } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import { RAQIV2ControlledSubcontextType } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import type { SpecOverride } from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** Page-wide Queue Service dashboard selections. An absent value means all. */
export type QueueServiceDashboardFilters = {
  queueName?: string;
  consumerGroup?: string;
};

const averageSummarySpec = {
  totalSummaryTypes: [{ type: RAQIV2SummaryType.Average }],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [],
} satisfies RAQIV2SummarySpec;

const getQueueFilter = ({ queueName }: QueueServiceDashboardFilters): QueryFilter[] =>
  queueName == null
    ? []
    : [{ dimension: RAQIV2Dimension.QueueServiceQueueName, values: [queueName] }];

const getQueueAndConsumerGroupFilter = (filters: QueueServiceDashboardFilters): QueryFilter[] => [
  ...getQueueFilter(filters),
  ...(filters.consumerGroup == null
    ? []
    : [{ dimension: RAQIV2Dimension.QueueServiceConsumerGroup, values: [filters.consumerGroup] }]),
];

const toFilterOverride = (filter: QueryFilter[]): Pick<SpecOverride, 'filter'> =>
  filter.length > 0 ? { filter: { intersect: filter } } : {};

// Requests and published bytes have no consumer group dimension, so only the queue filter applies.
const getRequestsChartConfig = (filters: QueueServiceDashboardFilters) =>
  ({
    type: AnalyticsComponentType.Chart,
    titleKey: translationKey('Title.QueueServiceRequests', TranslationNamespace.CloudServices),
    definitionTooltipKey: translationKey(
      'Description.QueueServiceRequests',
      TranslationNamespace.CloudServices,
    ),
    metric: RAQIV2Metric.QueueServiceRequests,
    overrides: {
      ...toFilterOverride(getQueueFilter(filters)),
      breakdown: {
        override: [RAQIV2Dimension.QueueServiceOperation, RAQIV2Dimension.QueueServiceStatus],
      },
    },
    chartType: ChartType.Spline,
    overlays: [],
    hideTotalSeriesInChart: true,
    summarySpec: averageSummarySpec,
  }) as const satisfies ChartConfig;

export const getRequestsSubcontextConfig = (filters: QueueServiceDashboardFilters) =>
  ({
    type: AnalyticsComponentType.ControlledSubcontext,
    subcontextType: RAQIV2ControlledSubcontextType.DimensionFilterAndBreakdownOverride,
    body: getRequestsChartConfig(filters),
    controlConfigs: [
      {
        filterDimension: RAQIV2Dimension.QueueServiceOperation,
        breakdownDimensions: [],
        unfilteredEntry: {
          text: translationKey('Label.All', TranslationNamespace.Analytics),
          breakdownDimensions: [RAQIV2Dimension.QueueServiceOperation],
        },
      },
      {
        filterDimension: RAQIV2Dimension.QueueServiceStatus,
        breakdownDimensions: [],
        unfilteredEntry: {
          text: translationKey('Label.All', TranslationNamespace.Analytics),
          breakdownDimensions: [RAQIV2Dimension.QueueServiceStatus],
        },
      },
    ],
  }) as const satisfies AnalyticsControlledSubcontextConfig;

export const getBytesChartConfig = (filters: QueueServiceDashboardFilters) =>
  ({
    type: AnalyticsComponentType.Chart,
    titleKey: translationKey('Title.QueueServiceBytes', TranslationNamespace.CloudServices),
    definitionTooltipKey: translationKey(
      'Description.QueueServiceBytes',
      TranslationNamespace.CloudServices,
    ),
    chartType: ChartType.MultipleMetricSpline,
    shareYAxis: true,
    metricsConfig: [
      {
        metric: RAQIV2Metric.QueueServicePublishedBytes,
        overrides: toFilterOverride(getQueueFilter(filters)),
      },
      {
        metric: RAQIV2Metric.QueueServiceConsumedBytes,
        overrides: toFilterOverride(getQueueAndConsumerGroupFilter(filters)),
      },
    ],
    overlays: [],
  }) as const satisfies ChartConfig;

export const getConsumerLagChartConfig = (filters: QueueServiceDashboardFilters) =>
  ({
    type: AnalyticsComponentType.Chart,
    titleKey: translationKey('Title.QueueServiceConsumerLag', TranslationNamespace.CloudServices),
    definitionTooltipKey: translationKey(
      'Description.QueueServiceConsumerLag',
      TranslationNamespace.CloudServices,
    ),
    metric: RAQIV2Metric.QueueServiceConsumerLag,
    overrides: {
      ...toFilterOverride(getQueueAndConsumerGroupFilter(filters)),
      breakdown: {
        override: [
          RAQIV2Dimension.QueueServiceQueueName,
          RAQIV2Dimension.QueueServiceConsumerGroup,
        ],
      },
    },
    chartType: ChartType.Spline,
    overlays: [],
    hideTotalSeriesInChart: true,
    summarySpec: averageSummarySpec,
  }) as const satisfies ChartConfig;

export const getDeliveryFailuresChartConfig = (filters: QueueServiceDashboardFilters) =>
  ({
    type: AnalyticsComponentType.Chart,
    titleKey: translationKey(
      'Title.QueueServiceDeliveryFailures',
      TranslationNamespace.CloudServices,
    ),
    definitionTooltipKey: translationKey(
      'Description.QueueServiceDeliveryFailures',
      TranslationNamespace.CloudServices,
    ),
    metric: RAQIV2Metric.QueueServiceDeliveryFailures,
    overrides: {
      ...toFilterOverride(getQueueAndConsumerGroupFilter(filters)),
      breakdown: {
        override: [
          RAQIV2Dimension.QueueServiceQueueName,
          RAQIV2Dimension.QueueServiceConsumerGroup,
          RAQIV2Dimension.QueueServiceFailure,
        ],
      },
    },
    chartType: ChartType.Spline,
    overlays: [],
    hideTotalSeriesInChart: true,
    summarySpec: averageSummarySpec,
  }) as const satisfies ChartConfig;

const quotaPercentageSummarySpec = {
  totalSummaryTypes: [{ type: RAQIV2SummaryType.QuotaPercentageUsage }],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [],
} satisfies RAQIV2SummarySpec;

// Quotas are charged per universe, so the queue and consumer group filters don't apply to these charts.
const requestSourceBreakdownOverride = {
  breakdown: {
    override: [RAQIV2Dimension.QueueServiceRequestSource],
  },
} as const satisfies SpecOverride;

export const chartConfigQueueServiceConsumedPublishRequests = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.QueueServiceConsumedPublishRequests',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceConsumedPublishRequests',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.QueueServiceConsumedPublishRequests,
  overrides: requestSourceBreakdownOverride,
  chartType: ChartType.Spline,
  comparison: { chip: false },
  overlays: [],
  hideTotalSeriesInChart: false,
  showQuotaWithBreakdown: true,
  summarySpec: quotaPercentageSummarySpec,
} as const satisfies ChartConfig;

export const chartConfigQueueServiceConsumedPollRequests = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.QueueServiceConsumedPollRequests',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceConsumedPollRequests',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.QueueServiceConsumedPollRequests,
  overrides: requestSourceBreakdownOverride,
  chartType: ChartType.Spline,
  comparison: { chip: false },
  overlays: [],
  hideTotalSeriesInChart: false,
  showQuotaWithBreakdown: true,
  summarySpec: quotaPercentageSummarySpec,
} as const satisfies ChartConfig;

export const chartConfigQueueServiceConsumedCommitRequests = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Title.QueueServiceConsumedCommitRequests',
    TranslationNamespace.CloudServices,
  ),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceConsumedCommitRequests',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.QueueServiceConsumedCommitRequests,
  overrides: requestSourceBreakdownOverride,
  chartType: ChartType.Spline,
  comparison: { chip: false },
  overlays: [],
  hideTotalSeriesInChart: false,
  showQuotaWithBreakdown: true,
  summarySpec: quotaPercentageSummarySpec,
} as const satisfies ChartConfig;
