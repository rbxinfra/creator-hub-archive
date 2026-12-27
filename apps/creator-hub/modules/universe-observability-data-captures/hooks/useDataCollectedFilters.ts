import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import type { DateRangeSelection } from '@modules/universe-observability/types/Filters';
import {
  DataCollectedFilterFormSchema,
  type DataCollectedFilters,
} from '../types/dataCaptureFilters';
import type { DataCaptureSurface } from '../types/dataCaptureRequestFormValues';
import {
  syncDataCollectedStateToUrl,
  urlParamsToDataCollectedState,
} from '../utils/urlDataCollectedFilterParams';

const useDataCollectedFilters = () => {
  const router = useRouter();
  const state = useMemo(
    () => urlParamsToDataCollectedState(router.isReady ? router.query : {}),
    [router.isReady, router.query],
  );

  const updateDateRange = useCallback(
    (dateRange: DateRangeSelection, surface: DataCaptureSurface = state.surface) => {
      syncDataCollectedStateToUrl(router, dateRange, surface, state.filters, state.requestKey);
    },
    [router, state.filters, state.requestKey, state.surface],
  );

  const updateFilters = useCallback(
    (filters: DataCollectedFilters, surface: DataCaptureSurface = state.surface) => {
      syncDataCollectedStateToUrl(router, state.dateRange, surface, filters, state.requestKey);
    },
    [router, state.dateRange, state.requestKey, state.surface],
  );

  const clearRequestKey = useCallback(
    (surface: DataCaptureSurface = state.surface) => {
      syncDataCollectedStateToUrl(router, state.dateRange, surface, state.filters);
    },
    [router, state.dateRange, state.filters, state.surface],
  );

  const updateSurface = useCallback(
    (surface: DataCaptureSurface) => {
      syncDataCollectedStateToUrl(
        router,
        state.dateRange,
        surface,
        DataCollectedFilterFormSchema.parse({}),
      );
    },
    [router, state.dateRange],
  );

  return {
    ...state,
    clearRequestKey,
    updateDateRange,
    updateFilters,
    updateSurface,
    isUrlReady: router.isReady,
  };
};

export default useDataCollectedFilters;
