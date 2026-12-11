import { RAQIV2Dimension, RAQIV2UIPseudoDimension } from '@rbx/creator-analytics/configured';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import type { RAQIV2QueryFilter } from '@modules/clients/analytics';
import { isChartConfiguratorMetric } from '../chartConfigurator/chartConfiguratorMetricsConfig';
import {
  MAX_TABLE_METRIC_COLUMNS,
  type AnalyticsTableMetricColumn,
} from '../components/RAQIV2/table/AnalyticsTableMetricColumn';
import { isMetricTableColumnConfig } from '../constants/RAQIV2PredefinedTableColumnConfig';
import type { AnalyticsTableConfig } from '../constants/RAQIV2PredefinedTableConfig';
import {
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
  isCustomEventsAtomicMetricLike,
} from '../types/ComputedMetric';
import type RAQIV2TableContext from '../types/RAQIV2TableContext';
import computeRAQIV2SpecOverride from '../utils/computeRAQIV2SpecOverride';
import type ExploreNavigationTarget from './ExploreNavigationTarget';

const hasSameTimeRange = (left: TExplicitTimeRangeSpec, right: TExplicitTimeRangeSpec): boolean =>
  left.startTime.getTime() === right.startTime.getTime() &&
  left.endTime.getTime() === right.endTime.getTime() &&
  left.rangeType === right.rangeType &&
  left.snapGranularity === right.snapGranularity;

/** Explore tables share one time range, granularity and breakdown across their columns. */
export default function getExploreTableState(
  config: AnalyticsTableConfig,
  context: RAQIV2TableContext,
): Extract<ExploreNavigationTarget, { kind: 'table' }> | null {
  if (config.dataColumns.length > MAX_TABLE_METRIC_COLUMNS) {
    return null;
  }
  const columns: AnalyticsTableMetricColumn[] = [];
  let firstSpec: RAQIV2TableContext | undefined;
  for (const column of config.dataColumns) {
    if (!isMetricTableColumnConfig(column)) {
      return null;
    }
    const spec = computeRAQIV2SpecOverride(context, column.overrides ?? {});
    if (spec.limit !== undefined || column.isComparisonDataShown) {
      return null;
    }
    if (
      firstSpec &&
      (spec.granularity !== firstSpec.granularity ||
        !hasSameTimeRange(spec.timeSpec, firstSpec.timeSpec) ||
        (spec.breakdown?.length ?? 0) !== (firstSpec.breakdown?.length ?? 0) ||
        (spec.breakdown ?? []).some(
          (dimension, index) => dimension !== firstSpec?.breakdown?.[index],
        ))
    ) {
      return null;
    }
    firstSpec ??= spec;
    if (isComputedMetric(column.metric)) {
      // Formula sources own their filters. A column-wide filter cannot be represented independently.
      if (spec.filter?.length) {
        return null;
      }
      columns.push({ type: 'formula', key: column.key, metric: column.metric });
    } else {
      const metric = getUIMetricFromAtomicMetricLike(column.metric);
      if (!isChartConfiguratorMetric(metric)) {
        return null;
      }
      const filters: readonly RAQIV2QueryFilter[] | undefined = isCustomEventsAtomicMetricLike(
        column.metric,
      )
        ? [
            ...(spec.filter ?? []),
            { dimension: RAQIV2Dimension.CustomEventName, values: [column.metric.customEventName] },
            ...(column.metric.aggregationType
              ? [
                  {
                    dimension: RAQIV2UIPseudoDimension.AggregationType,
                    values: [column.metric.aggregationType],
                  } satisfies RAQIV2QueryFilter,
                ]
              : []),
          ]
        : spec.filter;
      columns.push({ type: 'metric', key: column.key, metric, filters });
    }
  }
  return firstSpec && columns.length > 0
    ? { kind: 'table', context: { ...firstSpec, filter: [] }, columns }
    : null;
}
