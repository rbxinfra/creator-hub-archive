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
import useSessionBrowserReturn from './useSessionBrowserReturn';

const useSessionBrowserFilters = (universeId: number) => {
  const router = useRouter();

  const browserFilters = useMemo(
    () =>
      router.isReady
        ? urlParamsToSessionBrowserFilters(router.query)
        : { dateRange: DEFAULT_DATE_RANGE_SELECTION },
    [router.isReady, router.query],
  );
  const { dateRange } = browserFilters;
  const sessionFilters = useMemo(
    () => SessionFilterFormSchema.parse(browserFilters),
    [browserFilters],
  );
  // Coming back from a session through the breadcrumb or left nav lands here without the filters
  // the creator had set, because those links can't carry this page's query string. This puts the
  // filters and the table's page back; see `useSessionBrowserReturn` for the full reasoning.
  const {
    isRestoring: isRestoringFilters,
    returnPage,
    recordPage,
  } = useSessionBrowserReturn({ universeId, dateRange, sessionFilters });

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
    // While restored filters are on their way into the URL, the filters above are still the
    // defaults. Reporting the URL as not ready keeps the page from querying them in the meantime.
    isUrlReady: router.isReady && !isRestoringFilters,
    returnPage,
    recordPage,
  };
};

export default useSessionBrowserFilters;
