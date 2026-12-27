import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { brandString } from '@modules/charts-generic/types/Branded';
import type { AnalyticsComponentConfig } from '../types/RAQIV2PageConfig';
import getAnalyticsChartIdentity, {
  type UniqueKeyForAnalyticsComponent,
} from './getAnalyticsChartIdentity';
import getStableKey from './getStableKey';

/**
 * Frequently we need to use a unique key per-chart, when rendering react,
 * identifying the chart as part of a selector, etc. This function will
 * return a stable key for a given chart config object --
 * or its RAQIV2PredefinedChartKey if it has one.
 */
const getUniqueKeyForAnalyticsComponent = (
  config: AnalyticsComponentConfig,
): UniqueKeyForAnalyticsComponent => {
  switch (config.type) {
    case AnalyticsComponentType.TabbedChart:
    case AnalyticsComponentType.Chart:
      return getAnalyticsChartIdentity(config);
    case AnalyticsComponentType.Table:
      return brandString<UniqueKeyForAnalyticsComponent>(config.tableKey ?? getStableKey(config));
    case AnalyticsComponentType.TabbedTable:
    case AnalyticsComponentType.SummaryCard:
    case AnalyticsComponentType.NonGeneric:
    case AnalyticsComponentType.ControlledSubcontext:
    default:
      return brandString<UniqueKeyForAnalyticsComponent>(getStableKey(config));
  }
};

export default getUniqueKeyForAnalyticsComponent;
