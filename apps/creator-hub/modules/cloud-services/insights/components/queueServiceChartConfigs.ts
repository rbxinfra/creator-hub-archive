import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { RAQIV2SummarySpec } from '@modules/experience-analytics-shared/adapters/genericRAQIV2ChartSummaryAdapter';
import type { AnalyticsControlledSubcontextConfig } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import { RAQIV2ControlledSubcontextType } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const averageSummarySpec = {
  totalSummaryTypes: [{ type: RAQIV2SummaryType.Average }],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [],
} satisfies RAQIV2SummarySpec;

const chartConfigQueueServiceRequests = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey('Title.QueueServiceRequests', TranslationNamespace.CloudServices),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceRequests',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.QueueServiceRequests,
  overrides: {
    breakdown: {
      override: [RAQIV2Dimension.QueueServiceOperation, RAQIV2Dimension.QueueServiceStatus],
    },
  },
  chartType: ChartType.Spline,
  overlays: [],
  hideTotalSeriesInChart: true,
  summarySpec: averageSummarySpec,
} as const satisfies ChartConfig;

export const controlledSubcontextConfigQueueServiceRequests = {
  type: AnalyticsComponentType.ControlledSubcontext,
  subcontextType: RAQIV2ControlledSubcontextType.DimensionFilterAndBreakdownOverride,
  body: chartConfigQueueServiceRequests,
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
} as const satisfies AnalyticsControlledSubcontextConfig;

export const chartConfigQueueServiceBytes = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey('Title.QueueServiceBytes', TranslationNamespace.CloudServices),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceBytes',
    TranslationNamespace.CloudServices,
  ),
  chartType: ChartType.MultipleMetricSpline,
  metricsConfig: [
    { metric: RAQIV2Metric.QueueServicePublishedBytes, overrides: {} },
    { metric: RAQIV2Metric.QueueServiceConsumedBytes, overrides: {} },
  ],
  overlays: [],
} as const satisfies ChartConfig;

const chartConfigQueueServiceConsumerLag = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey('Title.QueueServiceConsumerLag', TranslationNamespace.CloudServices),
  definitionTooltipKey: translationKey(
    'Description.QueueServiceConsumerLag',
    TranslationNamespace.CloudServices,
  ),
  metric: RAQIV2Metric.QueueServiceConsumerLag,
  overrides: {
    breakdown: {
      override: [RAQIV2Dimension.QueueServiceQueueName, RAQIV2Dimension.QueueServiceConsumerGroup],
    },
  },
  chartType: ChartType.Spline,
  overlays: [],
  hideTotalSeriesInChart: true,
  summarySpec: averageSummarySpec,
} as const satisfies ChartConfig;

export const controlledSubcontextConfigQueueServiceConsumerLag = {
  type: AnalyticsComponentType.ControlledSubcontext,
  subcontextType: RAQIV2ControlledSubcontextType.DimensionFilterAndBreakdownOverride,
  body: chartConfigQueueServiceConsumerLag,
  controlConfigs: [
    {
      filterDimension: RAQIV2Dimension.QueueServiceQueueName,
      breakdownDimensions: [],
      unfilteredEntry: {
        text: translationKey('Label.All', TranslationNamespace.Analytics),
        breakdownDimensions: [RAQIV2Dimension.QueueServiceQueueName],
      },
    },
    {
      filterDimension: RAQIV2Dimension.QueueServiceConsumerGroup,
      breakdownDimensions: [],
      unfilteredEntry: {
        text: translationKey('Label.All', TranslationNamespace.Analytics),
        breakdownDimensions: [RAQIV2Dimension.QueueServiceConsumerGroup],
      },
    },
  ],
} as const satisfies AnalyticsControlledSubcontextConfig;

const chartConfigQueueServiceDeliveryFailures = {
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
} as const satisfies ChartConfig;

export const controlledSubcontextConfigQueueServiceDeliveryFailures = {
  type: AnalyticsComponentType.ControlledSubcontext,
  subcontextType: RAQIV2ControlledSubcontextType.DimensionFilterAndBreakdownOverride,
  body: chartConfigQueueServiceDeliveryFailures,
  controlConfigs: [
    {
      filterDimension: RAQIV2Dimension.QueueServiceQueueName,
      breakdownDimensions: [],
      unfilteredEntry: {
        text: translationKey('Label.All', TranslationNamespace.Analytics),
        breakdownDimensions: [RAQIV2Dimension.QueueServiceQueueName],
      },
    },
    {
      filterDimension: RAQIV2Dimension.QueueServiceConsumerGroup,
      breakdownDimensions: [],
      unfilteredEntry: {
        text: translationKey('Label.All', TranslationNamespace.Analytics),
        breakdownDimensions: [RAQIV2Dimension.QueueServiceConsumerGroup],
      },
    },
  ],
} as const satisfies AnalyticsControlledSubcontextConfig;
