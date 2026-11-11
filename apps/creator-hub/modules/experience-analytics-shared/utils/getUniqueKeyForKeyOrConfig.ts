import type { ChartConfig } from '../types/RAQIV2ChartConfig';
import type { TabbedChartConfig } from '../types/RAQIV2TabbedChartConfig';
import getAnalyticsChartIdentity from './getAnalyticsChartIdentity';
import type { UniqueKeyForAnalyticsComponent } from './getAnalyticsChartIdentity';

export type { UniqueKeyForAnalyticsComponent } from './getAnalyticsChartIdentity';

export type AnalyticsComponentConfigLiteralForUniqueKey = ChartConfig | TabbedChartConfig;

export const getUniqueKeyForKeyOrConfig = <T>(
  chartKeyOrConfig: T,
  getConfigFromKeyOrConfig: (keyOrConfig: T) => AnalyticsComponentConfigLiteralForUniqueKey,
): UniqueKeyForAnalyticsComponent => {
  const config = getConfigFromKeyOrConfig(chartKeyOrConfig);
  return getAnalyticsChartIdentity(config);
};
