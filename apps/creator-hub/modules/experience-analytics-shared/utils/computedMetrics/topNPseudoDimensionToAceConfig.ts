import type { TopNConfig, QueryFilter } from '@rbx/client-analytics-query-gateway/v1';
import type {
  RAQIV2Dimension,
  RAQIV2Metric,
  TUIPseudoDimensionTopNBreakdownConfig,
} from '@rbx/creator-analytics/configured';

/**
 * A `TopNConfig` narrowed to what a resolved Creator Hub TopN display config can
 * actually produce: the dimension and order metric are real API values (never
 * pseudo-dimensions), and the fields the display config always supplies are
 * required rather than inheriting the wire type's optionality.
 *
 * An omitted `orderTimeRange` ranks over the full query range.
 */
export type RankTopNConfig = Omit<
  TopNConfig,
  'dimension' | 'orderByMetric' | 'n' | 'excludeOtherSeries' | 'orderTimeRangeDays'
> & {
  dimension: RAQIV2Dimension;
  n: number;
  includeOtherSeries: boolean;
  orderByMetric?: RAQIV2Metric;
  orderTimeRange?: RankOrderWindow;
};

export type RankOrderWindow =
  | { trailingDays: { days: number } }
  | { trailingPeriods: { periods: number } };

export const topNPseudoDimensionToAceConfig = (
  config: TUIPseudoDimensionTopNBreakdownConfig,
): RankTopNConfig => ({
  n: config.n,
  dimension: config.filterAndBreakdownDimension,
  orderByMetric: config.orderConfig?.metric,
  orderFilters: config.orderConfig?.filters?.map((filter): QueryFilter => ({
    dimension: filter.dimension,
    values: [...filter.values],
    operation: filter.operation,
  })),
  orderTimeRange:
    config.limitTimeRange !== 'query' && config.limitTimeRange.previousDays > 0
      ? { trailingDays: { days: config.limitTimeRange.previousDays } }
      : undefined,
  includeOtherSeries: config.showOther,
});
