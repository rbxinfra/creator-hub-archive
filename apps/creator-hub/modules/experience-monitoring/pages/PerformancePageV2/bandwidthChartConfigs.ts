import {
  RAQIV2Metric,
  RAQIV2PercentileType,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
} from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { RAQIV2SummarySpec } from '@modules/experience-analytics-shared/adapters/genericRAQIV2ChartSummaryAdapter';
import type { AnalyticsControlledSubcontextConfig } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import { RAQIV2ControlledSubcontextType } from '@modules/experience-analytics-shared/components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import type { TabbedChartConfig } from '@modules/experience-analytics-shared/types/RAQIV2TabbedChartConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// Each bandwidth chart is always broken down by DataModel instance type, using
// the per-metric TopN pseudo-dimension so the top 10 are ranked live per query
// (per selected metric + filters). Place/PlaceVersion/Platform/OS/MemoryGroup
// are page-level filters, not breakdowns.

const bwChart = (
  metric: TRAQIV2NumericUIMetric,
  breakdown: RAQIV2UIPseudoDimension,
  labelKey: string,
  chartType: ChartType.Area | ChartType.Spline,
  tabSummarySpec?: RAQIV2SummarySpec,
): ChartConfig => ({
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(labelKey, TranslationNamespace.Analytics),
  metric,
  overrides: {
    breakdown: { override: [breakdown] },
  },
  chartType,
  ...(tabSummarySpec && { tabSummarySpec }),
});

// For now, this reports the sum of the top 10 instance types.
const sumOfInstanceTypesTabSummarySpec: RAQIV2SummarySpec = {
  totalSummaryTypes: [{ type: RAQIV2SummaryType.Average }],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [{ type: RAQIV2SummaryType.TopBreakdown }],
};

// Group 1 — Bandwidth (bytes/sec), area charts.
// These two fan out over PercentileType (AVG/P10/P50/P90), so they live in
// RAQIV2UIMetric rather than RAQIV2Metric — same as ClientFps and
// ServerMemoryUsage. The percentile is chosen per-section by the in-chart
// control below. The Ups and MaxBytes groups are not fanned out and stay on
// RAQIV2Metric.
export const chartConfigBandwidthTotalRecvBps = bwChart(
  RAQIV2UIMetric.BandwidthTotalRecvBps,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvBps,
  'Label.Metric.BandwidthTotalRecvBps',
  ChartType.Area,
  sumOfInstanceTypesTabSummarySpec,
);

export const chartConfigBandwidthTotalSendBps = bwChart(
  RAQIV2UIMetric.BandwidthTotalSendBps,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalSendBps,
  'Label.Metric.BandwidthTotalSendBps',
  ChartType.Area,
  sumOfInstanceTypesTabSummarySpec,
);

const tabbedChartConfigBandwidthTotalBps = {
  type: AnalyticsComponentType.TabbedChart,
  titleKey: translationKey('Title.NetworkBandwidthSection', TranslationNamespace.Analytics),
  definitionTooltipKey: translationKey(
    'Description.BandwidthTotalRecvBps',
    TranslationNamespace.Analytics,
  ),
  tabs: [
    {
      chart: chartConfigBandwidthTotalRecvBps,
      tabLabel: translationKey('Title.BandwidthTabRecvTitle', TranslationNamespace.Analytics),
    },
    {
      chart: chartConfigBandwidthTotalSendBps,
      tabLabel: translationKey('Title.BandwidthTabSendTitle', TranslationNamespace.Analytics),
    },
  ],
} as const satisfies TabbedChartConfig;

// Group 2 — Update rate (updates/sec), area charts
export const chartConfigBandwidthTotalRecvUps = bwChart(
  RAQIV2Metric.BandwidthTotalRecvUpdatesPerSecond,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvUps,
  'Label.Metric.BandwidthTotalRecvUpdatesPerSecond',
  ChartType.Area,
  sumOfInstanceTypesTabSummarySpec,
);
export const chartConfigBandwidthTotalSendUps = bwChart(
  RAQIV2Metric.BandwidthTotalSendUpdatesPerSecond,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalSendUps,
  'Label.Metric.BandwidthTotalSendUpdatesPerSecond',
  ChartType.Area,
  sumOfInstanceTypesTabSummarySpec,
);

const tabbedChartConfigBandwidthTotalUps = {
  type: AnalyticsComponentType.TabbedChart,
  titleKey: translationKey('Title.NetworkUpdateRateSection', TranslationNamespace.Analytics),
  definitionTooltipKey: translationKey(
    'Description.BandwidthTotalRecvUpdatesPerSecond',
    TranslationNamespace.Analytics,
  ),
  tabs: [
    {
      chart: chartConfigBandwidthTotalRecvUps,
      tabLabel: translationKey('Title.BandwidthTabRecvTitle', TranslationNamespace.Analytics),
    },
    {
      chart: chartConfigBandwidthTotalSendUps,
      tabLabel: translationKey('Title.BandwidthTabSendTitle', TranslationNamespace.Analytics),
    },
  ],
} as const satisfies TabbedChartConfig;

// Group 3 — Max single-update size (KB), area charts.
export const chartConfigBandwidthTotalRecvMaxBytes = bwChart(
  RAQIV2Metric.BandwidthTotalRecvMaxBytes,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvMaxBytes,
  'Label.Metric.BandwidthTotalRecvMaxBytes',
  ChartType.Area,
);
export const chartConfigBandwidthTotalSendMaxBytes = bwChart(
  RAQIV2Metric.BandwidthTotalSendMaxBytes,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalSendMaxBytes,
  'Label.Metric.BandwidthTotalSendMaxBytes',
  ChartType.Area,
);

const tabbedChartConfigBandwidthMaxBytes = {
  type: AnalyticsComponentType.TabbedChart,
  titleKey: translationKey('Title.NetworkMaxSizeSection', TranslationNamespace.Analytics),
  definitionTooltipKey: translationKey(
    'Description.BandwidthTotalRecvMaxBytes',
    TranslationNamespace.Analytics,
  ),
  tabs: [
    {
      chart: chartConfigBandwidthTotalRecvMaxBytes,
      tabLabel: translationKey('Title.BandwidthTabRecvTitle', TranslationNamespace.Analytics),
    },
    {
      chart: chartConfigBandwidthTotalSendMaxBytes,
      tabLabel: translationKey('Title.BandwidthTabSendTitle', TranslationNamespace.Analytics),
    },
  ],
} as const satisfies TabbedChartConfig;

/**
 * In-chart Average/P10/P50/P90 selector for the bandwidth section.
 *
 * `BandwidthTotal{Recv,Send}Bps` fan out over `PercentileType`, so filtering on
 * that pseudo-dimension resolves the UI metric to the matching API metric
 * (`…BpsAvg`, `…BpsP10`, …) via `RAQIV2UIMetricToAPIConfig`. Same shape as
 * `controlledSubcontextConfigPerformanceClientFpsByPercentile`.
 *
 * `breakdownDimensions` is empty on purpose: each chart pins its own per-metric
 * TopN instance-type breakdown via `overrides.breakdown`, and this control must
 * not replace it. Note the TopN ranking is fixed to average bps regardless of
 * the selected percentile — `order_config.metric` is resolved at codegen time
 * and cannot vary per selection.
 */
const controlledSubcontextConfigBandwidthTotalBpsByPercentile = {
  type: AnalyticsComponentType.ControlledSubcontext,
  subcontextType: RAQIV2ControlledSubcontextType.DimensionFilterAndBreakdownOverride,
  body: tabbedChartConfigBandwidthTotalBps,
  controlConfigs: [
    {
      filterDimension: RAQIV2UIPseudoDimension.PercentileType,
      breakdownDimensions: [],
      defaultFilterDimensionValue: RAQIV2PercentileType.AVG,
    },
  ],
} as const satisfies AnalyticsControlledSubcontextConfig;

export const bandwidthNetworkTabBody = [
  // Section 1 — Bandwidth (bytes/sec), with an in-chart percentile selector
  controlledSubcontextConfigBandwidthTotalBpsByPercentile,
  // Section 2 — Update rate (updates/sec)
  tabbedChartConfigBandwidthTotalUps,
  tabbedChartConfigBandwidthMaxBytes,
] as const;
