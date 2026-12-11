import { RAQIV2Dimension, RAQIV2UIMetric } from '@rbx/creator-analytics/configured';
import type { RAQIV2QueryFilter } from '@modules/clients/analytics';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { getMetricForL7Smoothing } from '../../../chartConfigurator/l7MetricMapping';
import extractPseudoDimensionsFromFilters from '../../../utils/extractPseudoDimensionsFromFilters';
import type { AnalyticsTableMetricColumn } from './AnalyticsTableMetricColumn';
import {
  mergePerColumnAndPageLevelFilters,
  type AnalyticsTableMetricColumnInput,
} from './buildAnalyticsTableConfig';

/** Converts editable columns to query metrics using the preview's smoothing policy. */
export default function buildTableMetricColumnInputs(
  columns: readonly AnalyticsTableMetricColumn[],
  isL7SmoothingEnabled: boolean,
  pageLevelFilters: readonly RAQIV2QueryFilter[] | undefined,
): AnalyticsTableMetricColumnInput[] {
  return columns.flatMap((column): AnalyticsTableMetricColumnInput[] => {
    if (column.metric === null) {
      return [];
    }
    if (column.type === 'formula') {
      const { l7Smoothing: _l7Smoothing, ...formula } = column.metric;
      return [
        {
          key: column.key,
          metric: isL7SmoothingEnabled ? { ...formula, l7Smoothing: true } : formula,
        },
      ];
    }
    const filters = mergePerColumnAndPageLevelFilters(column.filters, pageLevelFilters);
    const { pseudoDimensionValues } = extractPseudoDimensionsFromFilters(
      filters,
      isValidEnumValue(RAQIV2UIMetric, column.metric) ? column.metric : undefined,
    );
    const customEventName = filters.find(
      (filter) => filter.dimension === RAQIV2Dimension.CustomEventName,
    )?.values[0];
    return [
      {
        key: column.key,
        metric: getMetricForL7Smoothing(column.metric, isL7SmoothingEnabled, {
          customEventName,
          pseudoDimensionValues,
        }),
        filter: column.filters,
      },
    ];
  });
}
