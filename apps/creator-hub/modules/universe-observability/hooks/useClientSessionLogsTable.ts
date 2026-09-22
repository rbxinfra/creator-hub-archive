import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { LogFilter } from '../types/Filters';
import useClientLogs from './useClientLogs';

const PAGE_SIZE = 50;
const MAX_AUTOMATIC_PAGE_LOADS = 20;
const ORDER_BY_BY_SORT_ORDER = {
  ascending: 'message_timestamp asc',
  descending: 'message_timestamp desc',
} as const;

/** Row order by message timestamp: `'descending'` is newest first, `'ascending'` is oldest first. */
export type ClientSessionLogsSortOrder = keyof typeof ORDER_BY_BY_SORT_ORDER;

type UseClientSessionLogsTableParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly filter?: LogFilter;
  /** When set, pages keep loading until the table reaches this timestamp. */
  readonly selectedTimestampMs?: number;
  readonly sortOrder?: ClientSessionLogsSortOrder;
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
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchNextPageError,
    isFetchingNextPage,
    isPending,
  } = useClientLogs({
    universeId,
    sessionId,
    pageSize: PAGE_SIZE,
    orderBy: ORDER_BY_BY_SORT_ORDER[sortOrder],
    filter,
  });

  const logs = useMemo(() => data?.pages.flatMap((page) => page.logs) ?? [], [data?.pages]);
  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage({ cancelRefetch: false });
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const lastPage = data?.pages[data.pages.length - 1];
  const navigation = useMemo(
    () => ({
      mode: 'infinite' as const,
      nextCursor: lastPage?.nextPageToken ?? null,
      onLoadMore: handleLoadMore,
      isLoadingMore: isFetchingNextPage,
      isLoadMoreError: isFetchNextPageError,
    }),
    [handleLoadMore, isFetchNextPageError, isFetchingNextPage, lastPage?.nextPageToken],
  );
  const resetKey = useMemo(
    () => JSON.stringify({ universeId, sessionId, filter, sortOrder }),
    [filter, sessionId, sortOrder, universeId],
  );
  const automaticPageLoadCountRef = useRef(0);
  useEffect(() => {
    automaticPageLoadCountRef.current = 0;
  }, [resetKey, selectedTimestampMs]);
  // How far through the session the loaded pages reach, in the direction they are paged in.
  const loadedThroughTimestampMs = useMemo(
    () =>
      logs.reduce(
        (reached, log) => {
          const timestampMs = log.messageTimestampMs.getTime();
          return sortOrder === 'ascending'
            ? Math.max(reached, timestampMs)
            : Math.min(reached, timestampMs);
        },
        sortOrder === 'ascending' ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      ),
    [logs, sortOrder],
  );

  // Chase a selection the loaded pages have not reached yet, but cap the work for log-heavy
  // sessions; the table's normal incremental loading remains available after the cap.
  useEffect(() => {
    const needsAnotherPage =
      selectedTimestampMs !== undefined &&
      (logs.length === 0 ||
        (sortOrder === 'ascending'
          ? selectedTimestampMs > loadedThroughTimestampMs
          : selectedTimestampMs < loadedThroughTimestampMs));
    if (
      needsAnotherPage &&
      hasNextPage &&
      !isFetchNextPageError &&
      !isFetchingNextPage &&
      automaticPageLoadCountRef.current < MAX_AUTOMATIC_PAGE_LOADS
    ) {
      automaticPageLoadCountRef.current += 1;
      void fetchNextPage({ cancelRefetch: false });
    }
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    loadedThroughTimestampMs,
    logs.length,
    selectedTimestampMs,
    sortOrder,
  ]);

  return {
    isError,
    isLoading: isPending || !sessionId || universeId == null || universeId <= 0,
    logs,
    navigation,
    resetKey,
  };
};

export default useClientSessionLogsTable;
