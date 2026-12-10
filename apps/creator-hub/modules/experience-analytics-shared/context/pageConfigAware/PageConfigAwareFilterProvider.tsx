'use memo';

import type { FC } from 'react';
import React, { useMemo, useCallback, useEffect, useRef } from 'react';
import { filterConfiguredValuesSupportedByDimension } from '@rbx/creator-analytics/configured';
import { resolveSurfaceFilterMigrationAndDefaults } from '@rbx/creator-analytics/core';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { toSupportedReplacementDimension } from '../../chartConfigurator/ChartConfiguratorDimensions';
import { getFilterBarDimensionForRAQIV2Dimension } from '../../constants/FilterDimensionConfig';
import type {
  UIFilters,
  UIFilterDimension,
} from '../../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import { AnalyticsCurrentFilterBundleContext } from '../AnalyticsCurrentFilterBundleProvider';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';

type PageConfigAwareFilterProviderProps = {
  children: React.ReactNode;
  config?: CreatorAnalyticsPageSurfaceConfig;
};

export const PageConfigAwareFilterProvider: FC<PageConfigAwareFilterProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const hasAppliedDefaultsRef = useRef(false);

  const filterDimensions = useMemo(() => config?.filterDimensions ?? [], [config]);
  const defaultFilters = useMemo(() => config?.defaultFilters ?? [], [config]);

  const knownDimensions = useMemo(
    () => filterDimensions.flatMap((dim) => getFilterBarDimensionForRAQIV2Dimension(dim) ?? []),
    [filterDimensions],
  );

  const knownFilters = rawParams.filters;

  useEffect(() => {
    if (hasAppliedDefaultsRef.current) {
      return;
    }
    hasAppliedDefaultsRef.current = true;

    const { shouldUpdate, nextFilters, updatedKnownDimensions } =
      resolveSurfaceFilterMigrationAndDefaults<UIFilterDimension, TRAQIV2Dimension>({
        knownFilters,
        knownDimensions,
        defaultFilters,
        resolveReplacementDimension: toSupportedReplacementDimension,
        filterValuesForDimension: filterConfiguredValuesSupportedByDimension,
      });

    if (shouldUpdate) {
      rawParams.setFilters(nextFilters, updatedKnownDimensions);
    }
  }, [defaultFilters, knownDimensions, knownFilters, rawParams]);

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
