import {
  RAQIV2Metric,
  RAQIV2UIMetric,
  RAQIV2UIMetricToAPIConfig,
  RAQIV2UIPseudoDimension,
  type RAQIV2APIMetric,
  type TRAQIV2UIMetric,
  type TRAQIV2UIMetricToAPIConfig,
} from '@rbx/creator-analytics/configured';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

/**
 * Returns every UI metric backed by `metric`. Most API variants map to one UI
 * metric, but shared backing metrics (e.g. `MemoryUsage*` shared by
 * `ServerMemoryUsageByServerAge` and `ServerMemoryUsageV2`) map to multiple.
 */
export const getUIMetrics = (
  metric: RAQIV2APIMetric | RAQIV2UIMetric | RAQIV2Metric,
): TRAQIV2UIMetric[] => {
  if (isValidEnumValue(RAQIV2UIMetric, metric) || isValidEnumValue(RAQIV2Metric, metric)) {
    return [metric];
  }

  // oxlint-disable-next-line typescript/no-unsafe-enum-assignment, typescript/no-unsafe-type-assertion -- ADHOC-cleanup - pre-existing tech debt surfaced by PR #13823 (proxy-module cleanup)
  const entries: [RAQIV2UIMetric, TRAQIV2UIMetricToAPIConfig][] = Object.entries(
    RAQIV2UIMetricToAPIConfig,
  ) as [RAQIV2UIMetric, TRAQIV2UIMetricToAPIConfig][];

  return entries
    .filter(([, config]) => {
      const { defaultMetric, dimension } = config;
      if (defaultMetric === metric) {
        return true;
      }

      switch (dimension) {
        case RAQIV2UIPseudoDimension.AggregationType: {
          const aggregationValues = Object.values(config.byAggregationType);
          if (aggregationValues.includes(metric)) {
            return true;
          }
          break;
        }
        case RAQIV2UIPseudoDimension.PercentileType: {
          const percentileValues = Object.values(config.byPercentileType);
          if (percentileValues.includes(metric)) {
            return true;
          }
          break;
        }
        default: {
          const exhaustiveCheck: never = dimension;
          // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- ADHOC-cleanup - pre-existing tech debt surfaced by PR #13823 (proxy-module cleanup)
          throw new Error(`Unhandled dimension: ${exhaustiveCheck}`);
        }
      }

      return false;
    })
    .map(([uiMetric]) => uiMetric);
};

export const getUIMetric = (
  metric: RAQIV2APIMetric | RAQIV2UIMetric | RAQIV2Metric,
): TRAQIV2UIMetric => {
  const uiMetric = getUIMetrics(metric)[0];
  if (uiMetric) {
    return uiMetric;
  }

  const errorMessage = `No UI metric found for API metric: ${metric}`;
  logAnalyticsError(errorMessage);
  throw new Error(errorMessage);
};

export default getUIMetric;
