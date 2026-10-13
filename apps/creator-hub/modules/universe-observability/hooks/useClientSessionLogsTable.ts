import { useMemo } from 'react';
import type { LogFilter } from '../types/Filters';
import useClientLogs from './useClientLogs';
import type { LogsSortOrder } from './useInfiniteLogsTable';
import useInfiniteLogsTable, {
  LOGS_ORDER_BY_BY_SORT_ORDER,
  LOGS_TABLE_PAGE_SIZE,
} from './useInfiniteLogsTable';

type UseClientSessionLogsTableParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly filter?: LogFilter;
  /** When set, pages keep loading until the table reaches this timestamp. */
  readonly selectedTimestampMs?: number;
  readonly sortOrder?: LogsSortOrder;
};

/**
 * Shared plumbing behind every client session logs table: paging, infinite navigation, and the
 * reset key that drops loaded pages when the query scope changes. Callers own their own filter
 * controls, so a table can be rendered with or without them.
 *
 * `sortOrder` is the order the session is both read and paged in, so the rows an incremental load
 * adds always land at the end of the table the reader scrolled to.
 *
 * Every input is expected to be final. A caller whose filter resolves asynchronously mounts the
 * component holding this hook only once that filter settles, rather than asking the hook to wait.
 */
const useClientSessionLogsTable = ({
  universeId,
  sessionId,
  filter,
  selectedTimestampMs,
  sortOrder = 'descending',
}: UseClientSessionLogsTableParams) => {
  const query = useClientLogs({
    universeId,
    sessionId,
    pageSize: LOGS_TABLE_PAGE_SIZE,
    orderBy: LOGS_ORDER_BY_BY_SORT_ORDER[sortOrder],
    filter,
  });
  const resetKey = useMemo(
    () => JSON.stringify({ universeId, sessionId, filter, sortOrder }),
    [filter, sessionId, sortOrder, universeId],
  );
  const { isError, isPending, logs, navigation } = useInfiniteLogsTable({
    query,
    resetKey,
    selectedTimestampMs,
    sortOrder,
  });

  return {
    isError,
    isLoading: isPending || !sessionId || universeId == null || universeId <= 0,
    logs,
    navigation,
    resetKey,
  };
};

export default useClientSessionLogsTable;
