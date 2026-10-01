/**
 * Layer 2: Page Config Aware Filter Provider
 *
 * This provider consumes raw query params from Layer 1 and applies page-config-based defaults
 * for filters. It provides to the EXISTING AnalyticsCurrentFilterBundleContext so that
 * existing hooks continue to work unchanged.
 */

import type { FC } from 'react';
import React, { useMemo, useCallback, useContext, useEffect, useRef } from 'react';
import {
  RAQIV2DimensionDisplayConfig,
  RAQIV2DimensionValueType,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import legacyFiltersToRAQIV2 from '../../adapters/legacyFiltersToRAQIV2';
import { toSupportedReplacementDimension } from '../../chartConfigurator/ChartConfiguratorDimensions';
import { getFilterBarDimensionForRAQIV2Dimension } from '../../constants/FilterDimensionConfig';
import type {
  UIFilterChangeOptions,
  UIFilters,
  UIFilterDimension,
} from '../../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import type { ExperienceAnalyticsCurrentFilterBundle } from '../AnalyticsCurrentFilterBundleProvider';
import { AnalyticsCurrentFilterBundleContext } from '../AnalyticsCurrentFilterBundleProvider';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';

// Re-export for convenience
export { AnalyticsCurrentFilterBundleContext as PageConfigAwareFilterContext };

type PageConfigAwareFilterProviderProps = {
  children: React.ReactNode;
  config?: CreatorAnalyticsPageSurfaceConfig;
};

/** Drops values an enum dimension doesn't define, e.g. ContinueToPlay for FirstPlayAcquisitionSource. */
const getValuesSupportedByDimension = (
  dimension: TRAQIV2Dimension,
  values: readonly string[],
): string[] => {
  const displayConfig = RAQIV2DimensionDisplayConfig[dimension];
  if (displayConfig.valueType !== RAQIV2DimensionValueType.Enum) {
    return [...values];
  }
  const supportedValues = new Set<string>(Object.values(displayConfig.dimensionValues));
  return values.filter((value) => supportedValues.has(value));
};

export const PageConfigAwareFilterProvider: FC<PageConfigAwareFilterProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const hasAppliedDefaultsRef = useRef(false);

  // Get filter config from surface config
  const filterDimensions = useMemo(() => config?.filterDimensions ?? [], [config]);
  const defaultFilters = useMemo(() => config?.defaultFilters ?? [], [config]);

  // Convert RAQI dimensions to filter bar dimensions
  const knownDimensions = useMemo(() => {
    return filterDimensions.flatMap((dim) => getFilterBarDimensionForRAQIV2Dimension(dim) ?? []);
  }, [filterDimensions]);

  // Get raw filters from Layer 1
  const knownFilters = rawParams.filters;

  // On initialization, migrate superseded filters from old URLs (e.g.
  // AcquisitionSource on a page that now offers FirstPlayAcquisitionSource)
  // and apply default filters. Both go through one setFilters call: two calls
  // in the same tick would each merge into the same stale query params.
  useEffect(() => {
    if (hasAppliedDefaultsRef.current) {
      return;
    }
    hasAppliedDefaultsRef.current = true;

    const knownDimensionSet = new Set<UIFilterDimension>(knownDimensions);
    const currentFilters = knownFilters.filter(({ dimension }) => knownDimensionSet.has(dimension));

    const supersededDimensions: UIFilterDimension[] = [];
    const migratedFilters: UIFilters = [];
    knownFilters.forEach(({ dimension, values }) => {
      const replacement = toSupportedReplacementDimension(dimension, knownDimensionSet);
      if (replacement === null) {
        return;
      }
      supersededDimensions.push(dimension);
      const isReplacementSet = [...currentFilters, ...migratedFilters].some(
        (filter) => filter.dimension === replacement,
      );
      const replacementValues = getValuesSupportedByDimension(replacement, values);
      if (!isReplacementSet && replacementValues.length > 0) {
        migratedFilters.push({ dimension: replacement, values: replacementValues });
      }
    });

    // Only apply defaults if there are no existing filters for those dimensions
    const filtersBeforeDefaults = [...currentFilters, ...migratedFilters];
    const initFilters = defaultFilters.filter(
      (filter) =>
        knownDimensionSet.has(filter.dimension) &&
        !filtersBeforeDefaults.some((f) => f.dimension === filter.dimension),
    );

    if (supersededDimensions.length > 0 || initFilters.length > 0) {
      const newFilters: UIFilters = [...filtersBeforeDefaults, ...initFilters];
      // Listing the superseded dimensions as known clears their legacy URL keys.
      rawParams.setFilters(newFilters, [...knownDimensions, ...supersededDimensions]);
    }
  }, [defaultFilters, knownDimensions, knownFilters, rawParams]);

  // Callback to change known filters
  const onKnownFiltersChange = useCallback(
    (newFilters: UIFilters, dims: Readonly<Array<UIFilterDimension>>) => {
      rawParams.setFilters(newFilters, dims);
    },
    [rawParams],
  );

  const onUnsupportedDimensionFilterDelete = useCallback(
    (dimension: TRAQIV2Dimension) => {
      rawParams.clearFilterDimensions([dimension]);
    },
    [rawParams],
  );

  const clearFilterDimensions = useCallback(
    (dimensions: ReadonlyArray<TRAQIV2Dimension>) => {
      rawParams.clearFilterDimensions(dimensions);
    },
    [rawParams],
  );

  // Provide to the existing context with the raw type
  const rawBundle = useMemo(
    () => ({
      knownFilters,
      onKnownFiltersChange,
      onUnsupportedDimensionFilterDelete,
      clearFilterDimensions,
    }),
    [knownFilters, onKnownFiltersChange, onUnsupportedDimensionFilterDelete, clearFilterDimensions],
  );

  return (
    <AnalyticsCurrentFilterBundleContext.Provider value={rawBundle}>
      {children}
    </AnalyticsCurrentFilterBundleContext.Provider>
  );
};

/**
 * Hook to get filter bundle that is filtered to supported dimensions
 * and has defaults applied. This is a convenience hook for Layer 2-aware code.
 * Existing code can continue using useRAQIAnalyticsCurrentFilterBundle.
 */
export const usePageConfigAwareFilterBundle = (
  raqiDimensions: ReadonlyArray<TRAQIV2Dimension>,
): ExperienceAnalyticsCurrentFilterBundle => {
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
    return raqiDimensions.flatMap((dim) => getFilterBarDimensionForRAQIV2Dimension(dim) ?? []);
  }, [raqiDimensions]);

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

export default PageConfigAwareFilterProvider;
