import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import { flatMapNonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import type { TabbedChartConfig } from '../types/RAQIV2TabbedChartConfig';
import type { TRAQIV2NumericUIMetric } from './AnalyticsMetricDisplayConfig';
import { getMetricsFromPredefinedChart } from './RAQIV2PredefinedChartConfig';

export const getMetricsFromPredefinedTabbedChart = (
  config: TabbedChartConfig,
): NonEmptyArray<TRAQIV2NumericUIMetric> =>
  flatMapNonEmptyArray(config.tabs, (tab) => getMetricsFromPredefinedChart(tab.chart));
