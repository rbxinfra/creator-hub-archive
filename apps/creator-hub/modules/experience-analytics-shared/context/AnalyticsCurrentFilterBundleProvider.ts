'use memo';

import { createContext, useContext, useMemo, useState } from 'react';
import type { TRAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { TQueryFilter as RAQIV2QueryFilter } from '@modules/clients/analytics/analyticsRAQIShared';
import legacyFiltersToRAQIV2 from '../adapters/legacyFiltersToRAQIV2';
import emptyFunction from '../constants/emptyFunction';
import { getFilterBarDimensionForRAQIV2Dimension } from '../constants/FilterDimensionConfig';
import type {
  NonRAQIUIFilterDimension,
  UIFilterChangeOptions,
  UIFilters,
  UIFilterDimension,
} from '../layout/ExperienceAnalyticsPageControlBar/filterUtils';

const DefaultAnalyticsCurrentFilterBundleRaw = {
  knownFilters: [],
  onKnownFiltersChange: emptyFunction,
  onUnsupportedDimensionFilterDelete: emptyFunction,
  clearFilterDimensions: emptyFunction,
};
type AnalyticsCurrentFilterBundleRaw = {
  knownFilters: UIFilters;
  onKnownFiltersChange: (
    filters: UIFilters,
    knownDimensions: Readonly<Array<UIFilterDimension>>,
    options?: UIFilterChangeOptions,
  ) => void;
  onUnsupportedDimensionFilterDelete: (dimension: TRAQIV2Dimension) => void;
  clearFilterDimensions: (dimensions: ReadonlyArray<TRAQIV2Dimension>) => void;
};

// Exported so that Layer 2 (PageConfigAwareFilterProvider) can provide to this same context
export const AnalyticsCurrentFilterBundleContext = createContext<AnalyticsCurrentFilterBundleRaw>(
  DefaultAnalyticsCurrentFilterBundleRaw,
);
AnalyticsCurrentFilterBundleContext.displayName = 'ExperienceAnalyticsCurrentFilter';

export type ExperienceAnalyticsCurrentFilterBundle = {
  filters: UIFilters;
  onFiltersChange: (filters: UIFilters, options?: UIFilterChangeOptions) => void;
  onUnsupportedDimensionFilterDelete: (dimension: TRAQIV2Dimension) => void;
  clearFilterDimensions: (dimensions: ReadonlyArray<TRAQIV2Dimension>) => void;
  raqiFilters: RAQIV2QueryFilter[];
};

/**
 * In order to allow for filter dimensions to cross page boundaries nicely, we actually retrieve
 * and change a superset of the query params that the current page "knows" about.
 *
 * This way, if you leave the performance page to visit another filtered page (user acquisition),
 * and you return to the performance page after poking around with the UA filters, your filters on
 * unrelated dimensions won't be affected.
 *
 * NOTE(gperkins@20230322): It's important to pass a stable reference in as knownDimensions here;
 * otherwise our memoization fails into an infinite loop.
 */
const useAnalyticsCurrentFilterBundleInternal = (
  legacyDimensions: ReadonlyArray<NonRAQIUIFilterDimension>,
  givenRaqiDimensions?: ReadonlyArray<TRAQIV2Dimension>,
  defaultFilters?: RAQIV2QueryFilter[],
): ExperienceAnalyticsCurrentFilterBundle => {
  const [isInitialization, setIsInitialization] = useState<boolean>(true);
  const {
    knownFilters,
    onKnownFiltersChange,
    onUnsupportedDimensionFilterDelete,
    clearFilterDimensions,
  } = useContext(AnalyticsCurrentFilterBundleContext);
  const raqiFilters = useMemo(() => {
    return legacyFiltersToRAQIV2(knownFilters);
  }, [knownFilters]);

  const knownDimensions = useMemo(() => {
    const raqiDimensions =
      givenRaqiDimensions?.flatMap((dim) => getFilterBarDimensionForRAQIV2Dimension(dim) ?? []) ??
      [];
    return [...legacyDimensions, ...(raqiDimensions ?? [])];
  }, [legacyDimensions, givenRaqiDimensions]);

  if (isInitialization && defaultFilters) {
    const initFilters = defaultFilters.filter(
      (filter) =>
        knownDimensions.some((dim) => dim === filter.dimension) &&
        !knownFilters.some((knownFilter) => knownFilter.dimension === filter.dimension),
    );
    if (initFilters.length > 0) {
      onKnownFiltersChange([...knownFilters, ...initFilters], knownDimensions);
    }
    setIsInitialization(false);
  }

  return useMemo(() => {
    const knownDimensionSet = new Set<UIFilterDimension>(knownDimensions);
    const filters = knownFilters.filter(({ dimension }) => knownDimensionSet.has(dimension));
    const onFiltersChange = (newFilters: UIFilters, options?: UIFilterChangeOptions) =>
      onKnownFiltersChange(newFilters, knownDimensions, options);
    return {
      filters,
      onFiltersChange,
      raqiFilters,
      onUnsupportedDimensionFilterDelete,
      clearFilterDimensions,
    };
  }, [
    knownDimensions,
    knownFilters,
    raqiFilters,
    onUnsupportedDimensionFilterDelete,
    clearFilterDimensions,
    onKnownFiltersChange,
  ]);
};

export const useMixedAnalyticsCurrentFilterBundle = (
  legacyDimensions: ReadonlyArray<NonRAQIUIFilterDimension>,
  raqiDimensions?: ReadonlyArray<TRAQIV2Dimension>,
  defaultFilters?: RAQIV2QueryFilter[],
): ExperienceAnalyticsCurrentFilterBundle => {
  return useAnalyticsCurrentFilterBundleInternal(legacyDimensions, raqiDimensions, defaultFilters);
};

export const useNonRAQIAnalyticsCurrentFilterBundle = (
  legacyDimensions: ReadonlyArray<NonRAQIUIFilterDimension>,
): ExperienceAnalyticsCurrentFilterBundle => {
  return useAnalyticsCurrentFilterBundleInternal(legacyDimensions);
};

const noLegacyFilterBarDimensions: ReadonlyArray<NonRAQIUIFilterDimension> = [];
export const useRAQIAnalyticsCurrentFilterBundle = (
  raqiDimensions: ReadonlyArray<TRAQIV2Dimension>,
  defaultFilters?: RAQIV2QueryFilter[],
): ExperienceAnalyticsCurrentFilterBundle => {
  return useAnalyticsCurrentFilterBundleInternal(
    noLegacyFilterBarDimensions,
    raqiDimensions,
    defaultFilters,
  );
};
