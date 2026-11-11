import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { brandString } from '@modules/charts-generic/types/Branded';
import type { ComputedMetric } from '../types/ComputedMetric';
import type { ChartConfig } from '../types/RAQIV2ChartConfig';
import type { TabbedChartConfig } from '../types/RAQIV2TabbedChartConfig';
import getStableKey from './getStableKey';

export type UniqueKeyForAnalyticsComponent = string & { UniqueKeyForAnalyticsComponent: never };

export const getComputedMetricQueryFingerprint = (computedMetric: ComputedMetric): string =>
  getStableKey(
    {
      sources: computedMetric.sources,
      formula: computedMetric.formula,
      l7Smoothing: computedMetric.l7Smoothing ?? false,
    },
    { sortArrays: false },
  );

/**
 * Explicit IDs identify independently selectable/resizable chart instances and
 * must survive presentation and query edits. Legacy unkeyed configs fall back
 * to their data definition; use an explicit ID for two instances of that definition.
 * Render values (including JSX and callbacks) never participate in this identity.
 */
const getAnalyticsChartIdentity = (
  config: ChartConfig | TabbedChartConfig,
): UniqueKeyForAnalyticsComponent => {
  if (config.chartKey) {
    return brandString<UniqueKeyForAnalyticsComponent>(config.chartKey);
  }

  const definition =
    config.type === AnalyticsComponentType.TabbedChart
      ? {
          type: config.type,
          tabs: config.tabs.map(({ chart }) =>
            typeof chart === 'string' ? chart : getAnalyticsChartIdentity(chart),
          ),
        }
      : {
          type: config.type,
          chartType: config.chartType,
          ...('metricsConfig' in config
            ? { metricsConfig: config.metricsConfig }
            : { metric: config.metric, overrides: config.overrides }),
          ...(config.computedMetric === undefined
            ? {}
            : { computedMetric: getComputedMetricQueryFingerprint(config.computedMetric) }),
        };

  return brandString<UniqueKeyForAnalyticsComponent>(
    getStableKey(definition, { sortArrays: false }),
  );
};

export default getAnalyticsChartIdentity;
