import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import {
  DEFAULT_DATE_RANGE_SELECTION,
  SessionFilterFormSchema,
  type DateRangeSelection,
  type SessionFilters,
} from '../types/Filters';
import {
  syncSessionBrowserFiltersToUrl,
  urlParamsToSessionBrowserFilters,
} from '../utils/urlSessionBrowserFilterParams';

const useSessionBrowserFilters = () => {
  const router = useRouter();

  const browserFilters = useMemo(
    () =>
      router.isReady
        ? urlParamsToSessionBrowserFilters(router.query)
        : { dateRange: DEFAULT_DATE_RANGE_SELECTION },
    [router.isReady, router.query],
  );
  const { dateRange } = browserFilters;
  const sessionFilters = useMemo(() => {
    const parseResult = SessionFilterFormSchema.safeParse(browserFilters);
    return parseResult.success ? parseResult.data : {};
  }, [browserFilters]);

  const updateDateRange = useCallback(
    (nextDateRange: DateRangeSelection) => {
      syncSessionBrowserFiltersToUrl(router, nextDateRange, sessionFilters);
    },
    [router, sessionFilters],
  );

  const updateSessionFilters = useCallback(
    (nextSessionFilters: SessionFilters) => {
      syncSessionBrowserFiltersToUrl(router, dateRange, nextSessionFilters);
    },
    [dateRange, router],
  );

  return {
    dateRange,
    sessionFilters,
    updateDateRange,
    updateSessionFilters,
    isUrlReady: router.isReady,
  };
};

export default useSessionBrowserFilters;
