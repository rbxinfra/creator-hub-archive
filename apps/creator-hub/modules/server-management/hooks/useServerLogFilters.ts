import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import type { ServerLogDateRangeSelection } from '../components/ServerDetailsPage/ServerLogsList/ServerLogsDateRangeControl';
import { POLLING_CONSTANTS } from '../constants';
import type {
  GameServerLogFilters,
  LogSeverityFilter,
  LogSeverityFilterOption,
} from '../types/GameServerLogControls';
import { syncLogFilterStateToUrl, urlParamsToLogFilterState } from '../utils/urlLogFilterParams';
import useDebounce from './useDebounce';

export const LOG_SEVERITY_FILTER_OPTIONS: LogSeverityFilterOption[] = ['all', 'warning', 'error'];

const LOG_SEVERITY_FILTER_VALUES: Record<LogSeverityFilterOption, LogSeverityFilter | undefined> = {
  all: undefined,
  warning: { output: false, info: false, warning: true, error: false },
  error: { output: false, info: false, warning: false, error: true },
};

type UseServerLogFiltersParams = {
  /** Lower bound for the 'all' date range preset. */
  createTime?: Date;
  /** Upper bound for the 'all' date range preset. */
  terminateTime?: Date;
};

export type ServerLogFiltersState = {
  rawSearch: string;
  setRawSearch: (value: string) => void;
  severityOption: LogSeverityFilterOption;
  handleSeverityChange: (value: string) => void;
  dateRangeSelection: ServerLogDateRangeSelection;
  setDateRangeSelection: (value: ServerLogDateRangeSelection) => void;
  /** Debounced filter to send to the logs API. */
  logFilter: GameServerLogFilters;
};

/** Search, severity, and date range state for a logs list, synced to the URL. */
const useServerLogFilters = ({
  createTime,
  terminateTime,
}: UseServerLogFiltersParams): ServerLogFiltersState => {
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });

  const [rawSearch, setRawSearch] = useState('');
  const [severityOption, setSeverityOption] = useState<LogSeverityFilterOption>('all');
  const [dateRangeSelection, setDateRangeSelection] = useState<ServerLogDateRangeSelection>({
    preset: 'all',
  });
  const debouncedSearch = useDebounce(rawSearch, POLLING_CONSTANTS.DEBOUNCE_DELAY_MS);

  // Restore filter state from the URL once the router is ready. Done during render
  // (guarded so it runs a single time) rather than in an effect to avoid a cascading
  // setState-in-effect.
  const [logsUrlReady, setLogsUrlReady] = useState(false);
  if (!logsUrlReady && router.isReady) {
    const parsed = urlParamsToLogFilterState(router.query);
    if (parsed.search != null) {
      setRawSearch(parsed.search);
    }
    if (parsed.severityOption != null) {
      setSeverityOption(parsed.severityOption);
    }
    if (parsed.dateRangeSelection != null) {
      setDateRangeSelection(parsed.dateRangeSelection);
    }
    setLogsUrlReady(true);
  }

  // The data fetch is debounced, but the URL reflects the raw search immediately.
  useEffect(() => {
    if (!logsUrlReady) {
      return;
    }
    syncLogFilterStateToUrl(routerRef.current, {
      search: rawSearch,
      severityOption,
      dateRangeSelection,
    });
  }, [rawSearch, severityOption, dateRangeSelection, logsUrlReady]);

  const logFilter = useMemo<GameServerLogFilters>(() => {
    const severity = LOG_SEVERITY_FILTER_VALUES[severityOption];
    const search = debouncedSearch.length > 0 ? debouncedSearch : undefined;
    let dateRange: { min?: Date; max?: Date } | undefined = undefined;

    // oxlint-disable-next-line react/purity -- relative presets are anchored to when the filters last changed, matching the server logs list
    const now = new Date();
    switch (dateRangeSelection.preset) {
      case 'last1Hour':
        dateRange = {
          min: new Date(now.getTime() - 60 * 60 * 1000), // 1 hour ago, UTC
        };
        break;
      case 'last1Day':
        dateRange = {
          min: new Date(now.getTime() - 24 * 60 * 60 * 1000), // 1 day ago, UTC
        };
        break;
      case 'last7Days':
        dateRange = {
          min: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), // 7 days ago, UTC
        };
        break;
      case 'custom':
        if (dateRangeSelection.customStart || dateRangeSelection.customEnd) {
          dateRange = {
            min: dateRangeSelection.customStart,
            max: dateRangeSelection.customEnd,
          };
        }
        break;
      case 'all':
        dateRange = {
          min: createTime,
          max: terminateTime,
        };
        break;
      default:
        // Leave undefined
        break;
    }

    return {
      severity,
      search,
      dateRange,
    };
  }, [severityOption, debouncedSearch, dateRangeSelection, createTime, terminateTime]);

  const handleSeverityChange = useCallback((value: string) => {
    const option = LOG_SEVERITY_FILTER_OPTIONS.find((o) => o === value);
    if (!option) {
      return;
    }
    setSeverityOption(option);
  }, []);

  return {
    rawSearch,
    setRawSearch,
    severityOption,
    handleSeverityChange,
    dateRangeSelection,
    setDateRangeSelection,
    logFilter,
  };
};

export default useServerLogFilters;
