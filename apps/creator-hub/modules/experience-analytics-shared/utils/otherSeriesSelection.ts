import type { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { RAQIV2DimensionDisplayConfig } from '@rbx/creator-hub-analytics-config';
import { AnalyticsQueryGatewayAPIFilterOperation as RAQIV2FilterOperation } from '@modules/clients/analytics/analyticsQueryGateway';
import type { QueryFilter as RAQIV2APIQueryFilter } from '@modules/clients/analytics/analyticsRAQIShared';

/**
 * A request's filters split for a filtered Other series. Main applies
 * scope + selection, Other applies scope + the selection's complement, and the
 * total and period summary apply scope alone, so the total equals the selected
 * series plus Other.
 */
export type OtherSeriesSelection = {
  /** Breakdown dimensions whose self-filter produces an Other series. */
  dimensions: RAQIV2Dimension[];
  /** The CONTAINS self-filters on `dimensions` that Other complements. */
  selectionFilters: RAQIV2APIQueryFilter[];
  /** Every other filter, including NOT_CONTAINS on `dimensions`. */
  scopeFilters: RAQIV2APIQueryFilter[];
};

/**
 * Whether `filter` is the CONTAINS self-filter that selects the values an Other
 * series complements. An omitted operation means CONTAINS. Other filters on the
 * same dimension, such as NOT_CONTAINS, keep scoping main, Other, and the total.
 */
const isSelectionFilter = (
  filter: RAQIV2APIQueryFilter,
  dimensions: readonly RAQIV2Dimension[],
): boolean =>
  dimensions.some((dimension) => dimension === filter.dimension) &&
  (filter.operation === undefined || filter.operation === RAQIV2FilterOperation.Contains);

/**
 * Resolves which breakdown dimensions show filtered Other (display config
 * `showOtherOnFilter` plus a CONTAINS self-filter) and splits the filters once,
 * so every query derives its filters from the same two halves.
 */
export const resolveOtherSeriesSelection = (
  apiBreakdown: readonly RAQIV2Dimension[],
  apiFilters: readonly RAQIV2APIQueryFilter[],
): OtherSeriesSelection => {
  const dimensions = apiBreakdown.filter(
    (dimension) =>
      RAQIV2DimensionDisplayConfig[dimension].showOtherOnFilter === true &&
      apiFilters.some((filter) => isSelectionFilter(filter, [dimension])),
  );
  const selectionFilters: RAQIV2APIQueryFilter[] = [];
  const scopeFilters: RAQIV2APIQueryFilter[] = [];
  apiFilters.forEach((filter) => {
    (isSelectionFilter(filter, dimensions) ? selectionFilters : scopeFilters).push(filter);
  });
  return { dimensions, selectionFilters, scopeFilters };
};

/** No filtered Other: every filter is scope. */
export const withoutOtherSeriesSelection = (
  apiFilters: readonly RAQIV2APIQueryFilter[],
): OtherSeriesSelection => ({
  dimensions: [],
  selectionFilters: [],
  scopeFilters: [...apiFilters],
});
