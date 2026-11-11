import { RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric, TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  RAQIV2ControlledSubcontextType,
  RAQIV2TimeRangeControlMode,
} from '../components/RAQIV2/subcontext/RAQIV2ControlledSubcontextConfig';
import {
  getMetricRelatedConfigFromPredefinedChart,
  getMetricsFromPredefinedChart,
} from '../constants/RAQIV2PredefinedChartConfig';
import { getMetricsFromPredefinedTabbedChart } from '../constants/RAQIV2PredefinedTabbedChartConfig';
import { isAnalyticsTableWithControlConfig } from '../constants/RAQIV2PredefinedTabbedTableConfigs';
import { isMetricTableColumnConfig } from '../constants/RAQIV2PredefinedTableColumnConfig';
import { getAtomicMetricsFromMetricLike } from '../types/ComputedMetric';
import type { RAQIV2UIComponent } from '../types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '../types/RAQIV2SpecialLayoutConfig';
import { getAPIMetricFromUIMetric } from './getAPIMetricFromUIMetric';

const getPredefinedComponentUIMetrics = (
  config: RAQIV2UIComponent,
  onlyPageGranularityMetrics = false,
): Array<TRAQIV2UIMetric> => {
  switch (config.type) {
    case AnalyticsComponentType.Chart: {
      if (onlyPageGranularityMetrics) {
        return getMetricRelatedConfigFromPredefinedChart(config)
          .filter(({ overrides }) => overrides.granularity == null)
          .map(({ metric }) => metric);
      }
      return getMetricsFromPredefinedChart(config);
    }
    case AnalyticsComponentType.TabbedChart: {
      if (onlyPageGranularityMetrics) {
        return config.tabs.flatMap(({ chart }) =>
          getMetricRelatedConfigFromPredefinedChart(chart)
            .filter(({ overrides }) => overrides.granularity == null)
            .map(({ metric }) => metric),
        );
      }
      return getMetricsFromPredefinedTabbedChart(config);
    }
    case AnalyticsComponentType.Table: {
      const { dataColumns } = config;
      // For computed metrics, fan out to the atomic source metrics so callers
      // (assistant query builder, etc.) see the underlying inputs.
      return dataColumns
        .filter(isMetricTableColumnConfig)
        .filter(({ overrides }) => !onlyPageGranularityMetrics || overrides?.granularity == null)
        .flatMap(({ metric }) => getAtomicMetricsFromMetricLike(metric));
    }
    case RAQIV2SpecialLayoutType.VerticalPriorityLayout: {
      const { firstColumn, secondColumn } = config;
      return [...firstColumn, ...secondColumn].flatMap((key) => {
        return getPredefinedComponentUIMetrics(key, onlyPageGranularityMetrics);
      });
    }
    case RAQIV2SpecialLayoutType.RowLayout:
    case RAQIV2SpecialLayoutType.TwoPerRowLayout:
    case RAQIV2SpecialLayoutType.FullWidthLayout: {
      const { items } = config;
      return items.flatMap((key) => {
        return getPredefinedComponentUIMetrics(key, onlyPageGranularityMetrics);
      });
    }
    case RAQIV2SpecialLayoutType.DropdownSelectorLayout: {
      const { items } = config;
      return items.flatMap(({ value }) => {
        return getPredefinedComponentUIMetrics(value, onlyPageGranularityMetrics);
      });
    }
    case RAQIV2SpecialLayoutType.SectionTitle: {
      return [];
    }
    case AnalyticsComponentType.SummaryCard: {
      const { metric } = config;
      if (onlyPageGranularityMetrics && config.overrides.granularity != null) {
        return [];
      }
      return [metric];
    }
    case AnalyticsComponentType.TabbedTable: {
      const dataColumns = config.tabs.flatMap(({ config: tableConfig }) =>
        isAnalyticsTableWithControlConfig(tableConfig)
          ? tableConfig.options.flatMap((option) => option.config.dataColumns)
          : tableConfig.dataColumns,
      );
      return dataColumns
        .filter(isMetricTableColumnConfig)
        .filter(({ overrides }) => !onlyPageGranularityMetrics || overrides?.granularity == null)
        .flatMap(({ metric }) => getAtomicMetricsFromMetricLike(metric));
    }
    case AnalyticsComponentType.ControlledSubcontext: {
      const { body } = config;
      if (
        onlyPageGranularityMetrics &&
        config.subcontextType === RAQIV2ControlledSubcontextType.TimeRangeOverride &&
        config.controlMode === RAQIV2TimeRangeControlMode.DateRangeDropdown &&
        config.dateRangeOptions.length > 0 &&
        config.dateRangeOptions.every(
          (range) => config.granularityByDateRangeOverride[range] != null,
        )
      ) {
        return [];
      }
      return getPredefinedComponentUIMetrics(body, onlyPageGranularityMetrics);
    }
    case AnalyticsComponentType.NonGeneric: {
      const { metrics } = config;
      return metrics;
    }
    default: {
      const exhaustiveCheck: never = config;
      throw new Error(`Unknown metrics for component type: ${String(exhaustiveCheck)}`);
    }
  }
};

export const getPageSurfaceMetrics = (body: RAQIV2UIComponent[]): TRAQIV2UIMetric[] => [
  ...new Set(body.flatMap((component) => getPredefinedComponentUIMetrics(component))),
];

/**
 * Metrics that participate in the page's selectable granularity control.
 * Components with their own granularity override are not controlled by that
 * selector, regardless of the pinned interval.
 */
export const getPageGranularityMetrics = (body: RAQIV2UIComponent[]): TRAQIV2UIMetric[] => [
  ...new Set(body.flatMap((component) => getPredefinedComponentUIMetrics(component, true))),
];

const getPredefinedComponentMetrics = (given: RAQIV2UIComponent): Array<TRAQIV2APIMetric> => {
  return getPredefinedComponentUIMetrics(given).map((metric) => {
    if (isValidEnumValue(RAQIV2Metric, metric)) {
      return metric;
    }
    return getAPIMetricFromUIMetric(metric, { percentile: null, aggregationType: null });
  });
};

export default getPredefinedComponentMetrics;
