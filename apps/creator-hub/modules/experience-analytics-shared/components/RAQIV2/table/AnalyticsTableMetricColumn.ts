import type { RAQIV2QueryFilter } from '@modules/clients/analytics';
import type { TChartConfiguratorMetrics } from '../../../chartConfigurator/chartConfiguratorMetricsConfig';

/**
 * Editable metric column for an analytics table. Each column corresponds to a
 * single metric column in the rendered table.
 */
export type AnalyticsTableMetricColumn = {
  type: 'metric';
  key: string;
  metric: TChartConfiguratorMetrics | null;
  filters?: readonly RAQIV2QueryFilter[];
};

/** Maximum total number of metric columns in a table (primary + additional). */
export const MAX_TABLE_METRIC_COLUMNS = 8;
