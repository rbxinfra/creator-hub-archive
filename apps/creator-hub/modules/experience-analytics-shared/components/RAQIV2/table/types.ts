import type { RAQIV2ChartResource } from '@modules/clients/analytics';
import type {
  TAnalyticsCustomTableColumnConfig,
  TAnalyticsMetricTableColumnConfig,
} from '../../../constants/RAQIV2PredefinedTableColumnConfig';
import type RAQIV2TableColumnSpec from '../../../types/RAQIV2TableColumnSpec';
import type RAQIV2TableContext from '../../../types/RAQIV2TableContext';

// Only what `fetchMetric` needs: the rest of the table context, like a `metricVariant` fanout, would
// change the query and break row ID matching. Plain data, so the JSON comparison of specs in
// `AnalyticsDataTable` refetches the column when the dates or filters change.
export type CustomColumnTableContext = Pick<
  RAQIV2TableContext,
  'timeSpec' | 'filter' | 'granularity'
>;

export type CustomTableColumnSpec<TColumnKey> = Omit<TAnalyticsCustomTableColumnConfig, 'key'> & {
  columnKey: TColumnKey;
  resource: RAQIV2ChartResource;
  // Only set for server-side sorted columns; backs the `getData` query context.
  tableContext?: CustomColumnTableContext;
};

export type MetricTableColumnSpec<TColumnKey> = RAQIV2TableColumnSpec &
  Omit<TAnalyticsMetricTableColumnConfig, 'key' | 'metric' | 'overrides'> & {
    columnKey: TColumnKey;
  };

export type TableColumnSpec<TColumnKey> =
  | MetricTableColumnSpec<TColumnKey>
  | CustomTableColumnSpec<TColumnKey>;

export const isRAQIV2TableColumnSpec = <TColumnKey>(
  spec: TableColumnSpec<TColumnKey>,
): spec is MetricTableColumnSpec<TColumnKey> => {
  return 'metric' in spec;
};

export type TablePaginationSpec = {
  initialPageSize?: number;
  pageSizeOptions?: number[];
} | null;
