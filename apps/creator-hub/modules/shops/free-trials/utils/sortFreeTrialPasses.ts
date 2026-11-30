import type { SortOrder } from '@modules/monetization-shared/table-sort/types';
import type { FreeTrialPass, FreeTrialPassMetricName, SortableFreeTrialColumn } from '../types';

type CompareFn = (a: FreeTrialPass, b: FreeTrialPass) => number;

/** Values by game pass ID for the metric columns. A missing map sorts every pass as missing. */
export type FreeTrialPassSortMetrics = Partial<
  Record<FreeTrialPassMetricName, ReadonlyMap<number, number>>
>;

// Matches the table cells, which show 0 for a pass with no revenue or redemptions row.
const METRIC_MISSING_VALUE: Partial<Record<FreeTrialPassMetricName, number>> = {
  creatorRevenue: 0,
  redemptions: 0,
};

const compareByName: CompareFn = (a, b) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
const compareByTrialEnabled: CompareFn = (a, b) =>
  Number(b.isTrialEnabled) - Number(a.isTrialEnabled);

/** Missing values sort below every number, so they lead an ascending sort and trail a descending one. */
const compareByMetric =
  (values: ReadonlyMap<number, number> | undefined, missingValue: number | undefined): CompareFn =>
  (a, b) => {
    const aValue = values?.get(a.gamePassId) ?? missingValue;
    const bValue = values?.get(b.gamePassId) ?? missingValue;
    if (aValue === undefined && bValue === undefined) {
      return 0;
    }
    if (aValue === undefined) {
      return -1;
    }
    if (bValue === undefined) {
      return 1;
    }
    return aValue - bValue;
  };

export function sortFreeTrialPasses(
  passes: FreeTrialPass[],
  column: SortableFreeTrialColumn | undefined,
  order: SortOrder,
  metrics?: FreeTrialPassSortMetrics,
): FreeTrialPass[] {
  if (order === 'default' || column === undefined) {
    return passes;
  }

  const comparators = {
    name: compareByName,
    isTrialEnabled: compareByTrialEnabled,
    creatorRevenue: compareByMetric(metrics?.creatorRevenue, METRIC_MISSING_VALUE.creatorRevenue),
    redemptions: compareByMetric(metrics?.redemptions, METRIC_MISSING_VALUE.redemptions),
    conversionRate: compareByMetric(metrics?.conversionRate, METRIC_MISSING_VALUE.conversionRate),
    purchaseRate: compareByMetric(metrics?.purchaseRate, METRIC_MISSING_VALUE.purchaseRate),
  } as const satisfies Record<SortableFreeTrialColumn, CompareFn>;

  const sorted = [...passes].sort(comparators[column]);
  return order === 'desc' ? sorted.toReversed() : sorted;
}
