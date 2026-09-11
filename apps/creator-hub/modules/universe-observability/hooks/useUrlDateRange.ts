import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { DEFAULT_DATE_RANGE_SELECTION, type DateRangeSelection } from '../types/Filters';
import { syncDateRangeToUrl, urlParamsToDateRange } from '../utils/urlDateRangeParams';

/**
 * Keeps the date range in the URL, matching the session browser so a range picked there survives
 * navigation into a session, and a range picked here survives a reload or a shared link.
 */
const useUrlDateRange = () => {
  const router = useRouter();

  const dateRange = useMemo(
    () => (router.isReady ? urlParamsToDateRange(router.query) : DEFAULT_DATE_RANGE_SELECTION),
    [router.isReady, router.query],
  );

  const updateDateRange = useCallback(
    (nextDateRange: DateRangeSelection) => {
      syncDateRangeToUrl(router, nextDateRange);
    },
    [router],
  );

  return { dateRange, updateDateRange, isUrlReady: router.isReady };
};

export default useUrlDateRange;
