import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';

const MAX_AUTOMATIC_PAGE_LOADS = 20;

export const LOGS_TABLE_PAGE_SIZE = 50;

export const LOGS_ORDER_BY_BY_SORT_ORDER = {
  ascending: 'message_timestamp asc',
  descending: 'message_timestamp desc',
} as const;

/** Row order by message timestamp: `'descending'` is newest first, `'ascending'` is oldest first. */
export type LogsSortOrder = keyof typeof LOGS_ORDER_BY_BY_SORT_ORDER;

type TimestampedLog = {
  readonly messageTimestampMs: Date;
};

type LogsPage<TLog extends TimestampedLog> = {
  readonly logs: readonly TLog[];
  readonly nextPageToken: string | undefined;
};

type UseInfiniteLogsTableParams<TLog extends TimestampedLog> = {
  /** Paged in `sortOrder`, so the rows an incremental load adds land at the end the reader scrolled to. */
  readonly query: UseInfiniteQueryResult<InfiniteData<LogsPage<TLog>>>;
  /** Changes whenever the query scope does, which starts the automatic paging budget over. */
  readonly resetKey: string;
  /** When set, pages keep loading until the table reaches this timestamp. */
  readonly selectedTimestampMs?: number;
  readonly sortOrder: LogsSortOrder;
};

/**
 * Paging behind every session logs table, whichever endpoint its logs come from: flattening pages,
 * infinite navigation, and loading ahead to reach a timestamp selected elsewhere on the page.
 */
const useInfiniteLogsTable = <TLog extends TimestampedLog>({
  query,
  resetKey,
  selectedTimestampMs,
  sortOrder,
}: UseInfiniteLogsTableParams<TLog>) => {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchNextPageError,
    isFetchingNextPage,
    isPending,
  } = query;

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

  return { isError, isPending, logs, navigation };
};

export default useInfiniteLogsTable;
