import {
  RAQIV2Metric,
  RAQIV2PercentileType,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
} from '@rbx/creator-analytics/configured';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import type { TabbedChartConfig } from '@modules/experience-analytics-shared/types/RAQIV2TabbedChartConfig';
import type { SpecOverride } from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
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
  filter?: SpecOverride['filter'],
): ChartConfig => ({
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(labelKey, TranslationNamespace.Analytics),
  metric,
  overrides: {
    breakdown: { override: [breakdown] },
    ...(filter ? { filter } : {}),
  },
  chartType,
});

// Group 1 — Bandwidth (bytes/sec), area charts.
// These two fan out over PercentileType (AVG/P10/P50/P90), so they live in
// RAQIV2UIMetric rather than RAQIV2Metric — same as ClientFps and
// ServerMemoryUsage. For now they are pinned to AVG via a PercentileType
// filter; the P10/P50/P90 in-chart selector is parked on branch
// DSA-5987-bandwidth-percentile-selector. The Ups and MaxBytes groups are not
// fanned out and stay on RAQIV2Metric.
const avgPercentileFilter: SpecOverride['filter'] = {
  intersect: [
    { dimension: RAQIV2UIPseudoDimension.PercentileType, values: [RAQIV2PercentileType.AVG] },
  ],
};

const chartConfigBandwidthTotalRecvBps = bwChart(
  RAQIV2UIMetric.BandwidthTotalRecvBps,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvBps,
  'Label.Metric.BandwidthTotalRecvBps',
  ChartType.Area,
  avgPercentileFilter,
);

const chartConfigBandwidthTotalSendBps = bwChart(
  RAQIV2UIMetric.BandwidthTotalSendBps,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalSendBps,
  'Label.Metric.BandwidthTotalSendBps',
  ChartType.Area,
  avgPercentileFilter,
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
const chartConfigBandwidthTotalRecvUps = bwChart(
  RAQIV2Metric.BandwidthTotalRecvUpdatesPerSecond,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvUps,
  'Label.Metric.BandwidthTotalRecvUpdatesPerSecond',
  ChartType.Area,
);
const chartConfigBandwidthTotalSendUps = bwChart(
  RAQIV2Metric.BandwidthTotalSendUpdatesPerSecond,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalSendUps,
  'Label.Metric.BandwidthTotalSendUpdatesPerSecond',
  ChartType.Area,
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

// Group 3 — Max single-update size (bytes, shown in KB/MB), area charts.
const chartConfigBandwidthTotalRecvMaxBytes = bwChart(
  RAQIV2Metric.BandwidthTotalRecvMaxBytes,
  RAQIV2UIPseudoDimension.TopInstanceTypeBwTotalRecvMaxBytes,
  'Label.Metric.BandwidthTotalRecvMaxBytes',
  ChartType.Area,
);
const chartConfigBandwidthTotalSendMaxBytes = bwChart(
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

export const bandwidthNetworkTabBody = [
  // Section 1 — Bandwidth (bytes/sec), Avg only
  tabbedChartConfigBandwidthTotalBps,
  // Section 2 — Update rate (updates/sec)
  tabbedChartConfigBandwidthTotalUps,
  tabbedChartConfigBandwidthMaxBytes,
] as const;
