import { useCallback, useMemo, useState } from 'react';
import type { LogFilter } from '../types/Filters';
import useClientSessionServerLogs from './useClientSessionServerLogs';
import useInfiniteLogsTable, { LOGS_TABLE_PAGE_SIZE } from './useInfiniteLogsTable';

// The table only needs the cursor to change once earlier logs arrive; the first read back has no
// page token of its own yet.
const FIRST_READ_BACK_CURSOR = 'first-read-back';

type UseClientSessionServerLogsTableParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
  readonly placeId?: number;
  readonly filter?: LogFilter;
  /** Where the table should be; the logs are read from here when it is outside what's loaded. */
  readonly selectedTimestampMs?: number;
  /** Server creation time: anchors at or before this have no earlier logs to read back. */
  readonly serverStartTimestampMs?: number;
};

/**
 * Paging, infinite navigation, and the reset key for a table of logs from the game server a client
 * session ran on, read oldest first so the rows run the same direction as the timeline.
 *
 * A server can run for hours, far too many logs to page through from its start to reach a time
 * selected near its end. So the logs are read from the selected time, in both directions: scrolling
 * down reads on toward the server's end, and scrolling up reads back toward its start. Once the
 * selection falls outside what's loaded, with more logs past it, the logs are read again from there.
 *
 * Every input is expected to be final. A caller whose filter resolves asynchronously mounts the
 * component holding this hook only once that filter settles, rather than asking the hook to wait.
 */
const useClientSessionServerLogsTable = ({
  universeId,
  sessionId,
  jobId,
  placeId,
  filter,
  selectedTimestampMs,
  serverStartTimestampMs,
}: UseClientSessionServerLogsTableParams) => {
  // Undefined reads from the server's start.
  const [anchorTimestampMs, setAnchorTimestampMs] = useState(selectedTimestampMs);
  const resetKey = useMemo(
    () => JSON.stringify({ universeId, sessionId, jobId, placeId, filter, anchorTimestampMs }),
    [anchorTimestampMs, filter, jobId, placeId, sessionId, universeId],
  );
  const laterLogsQuery = useClientSessionServerLogs({
    universeId,
    sessionId,
    jobId,
    placeId,
    startTimestampMs: anchorTimestampMs,
    pageSize: LOGS_TABLE_PAGE_SIZE,
    filter,
  });
  const {
    isError,
    isPending,
    logs: laterLogs,
    navigation: laterNavigation,
  } = useInfiniteLogsTable({ query: laterLogsQuery, resetKey, sortOrder: 'ascending' });

  // The read back starts only once the table asks for earlier logs, so the logs it keeps in place
  // as they arrive are always ones it asked for, even ones an earlier visit left cached. Tied to the
  // read it belongs to, so reading again from somewhere else starts without one.
  const [readingBackKey, setReadingBackKey] = useState<string>();
  const isReadingBack = readingBackKey === resetKey;
  const {
    data: earlierLogsData,
    fetchNextPage: fetchEarlierLogs,
    hasNextPage: hasMoreEarlierLogs,
    isError: isEarlierLogsError,
    isFetching: isFetchingEarlierLogs,
    isPending: isEarlierLogsPending,
    refetch: refetchEarlierLogs,
  } = useClientSessionServerLogs({
    universeId,
    sessionId,
    jobId,
    placeId,
    startTimestampMs: anchorTimestampMs,
    direction: 'before',
    isEnabled: isReadingBack,
    pageSize: LOGS_TABLE_PAGE_SIZE,
    filter,
  });
  const earlierLogsPages = isReadingBack ? earlierLogsData?.pages : undefined;
  // Each page read back holds logs from before the page ahead of it.
  const earlierLogs = useMemo(
    () => (earlierLogsPages ?? []).toReversed().flatMap((page) => page.logs),
    [earlierLogsPages],
  );
  const logs = useMemo(
    () => (earlierLogs.length === 0 ? laterLogs : [...earlierLogs, ...laterLogs]),
    [earlierLogs, laterLogs],
  );

  // From the server's start there is nothing before; otherwise there is until a read back ends.
  // A failed first read back still offers earlier logs, so the table can retry it.
  const hasEarlierLogs =
    anchorTimestampMs !== undefined &&
    (serverStartTimestampMs === undefined || anchorTimestampMs > serverStartTimestampMs) &&
    (!isReadingBack || isEarlierLogsPending || isEarlierLogsError || hasMoreEarlierLogs);
  const lastEarlierLogsPage = earlierLogsPages?.at(-1);
  const previousCursor = hasEarlierLogs
    ? (lastEarlierLogsPage?.nextPageToken ?? FIRST_READ_BACK_CURSOR)
    : null;
  const handleLoadPrevious = useCallback(() => {
    if (!isReadingBack) {
      setReadingBackKey(resetKey);
      return;
    }
    if (isFetchingEarlierLogs) {
      return;
    }
    // Reading back without any pages means the first read back failed, so it is tried again.
    if (earlierLogsData === undefined) {
      void refetchEarlierLogs();
      return;
    }
    if (hasMoreEarlierLogs) {
      void fetchEarlierLogs({ cancelRefetch: false });
    }
  }, [
    earlierLogsData,
    fetchEarlierLogs,
    hasMoreEarlierLogs,
    isFetchingEarlierLogs,
    isReadingBack,
    refetchEarlierLogs,
    resetKey,
  ]);
  const navigation = useMemo(
    () => ({
      ...laterNavigation,
      previousCursor,
      onLoadPrevious: handleLoadPrevious,
      isLoadingPrevious: isReadingBack && isFetchingEarlierLogs,
      isLoadPreviousError: isReadingBack && isEarlierLogsError,
    }),
    [
      handleLoadPrevious,
      isEarlierLogsError,
      isFetchingEarlierLogs,
      isReadingBack,
      laterNavigation,
      previousCursor,
    ],
  );

  // Adjusted during render rather than in an effect, so the stale window is never committed. A
  // freshly anchored query starts empty and then at the selection, so neither test re-fires on it.
  if (selectedTimestampMs !== undefined && selectedTimestampMs !== anchorTimestampMs) {
    // With nothing read yet, the read may as well start at the selection.
    const isNothingLoaded = isPending;
    // Logs read back from the start time sit before it; until some are, the start time is where
    // the loaded logs begin.
    const firstLoadedTimestampMs = logs.at(0)?.messageTimestampMs.getTime();
    const loadedFromTimestampMs =
      anchorTimestampMs === undefined
        ? undefined
        : Math.min(anchorTimestampMs, firstLoadedTimestampMs ?? anchorTimestampMs);
    const lastLoadedTimestampMs = logs.at(-1)?.messageTimestampMs.getTime();
    const isBeforeLoaded =
      hasEarlierLogs &&
      loadedFromTimestampMs !== undefined &&
      selectedTimestampMs < loadedFromTimestampMs;
    const isPastLoaded =
      laterLogsQuery.hasNextPage &&
      lastLoadedTimestampMs !== undefined &&
      selectedTimestampMs > lastLoadedTimestampMs;
    if (isNothingLoaded || isBeforeLoaded || isPastLoaded) {
      setAnchorTimestampMs(selectedTimestampMs);
    }
  }

  const hasIdentity = jobId !== undefined ? Boolean(jobId && placeId) : Boolean(sessionId);

  return {
    isError,
    isLoading: isPending || !hasIdentity || universeId == null || universeId <= 0,
    logs,
    navigation,
    resetKey,
  };
};

export default useClientSessionServerLogsTable;
