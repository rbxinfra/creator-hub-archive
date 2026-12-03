import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { gameObservabilityApi } from '../clients/gameObservabilityApi';
import type { LogFilter } from '../types/Filters';
import { ServerLogSchema } from '../types/ServerSession';
import { logFilterToQuery } from '../utils/logFilters';
import useClientSessionMetadata from './useClientSessionMetadata';

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_RETRIES = 3;
const DEFAULT_STALE_TIME_MS = 10 * 60 * 1000;
// A job runs a single place version, so naming the job is already enough to pick out its logs.
const ANY_PLACE_VERSION = '*';

/**
 * Which way from the start time the logs are read: `after` on toward the server's end, oldest
 * first, or `before` back toward its start, newest first. Each direction is a query of its own, so
 * a refetch only ever follows a query's page tokens the way that query issued them.
 */
export type ServerLogsReadDirection = 'after' | 'before';

export type UseClientSessionServerLogsParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  /** Direct server identity for the dedicated server-session page (bypasses client session metadata). */
  readonly jobId?: string;
  readonly placeId?: number;
  /** Where to start reading. Leave it out to read from the server's start, with nothing before. */
  readonly startTimestampMs?: number;
  readonly direction?: ServerLogsReadDirection;
  readonly isEnabled?: boolean;
  readonly pageSize?: number;
  /** Narrows the logs by severity or search. Its date range is replaced by the start time. */
  readonly filter?: LogFilter;
};

/**
 * Logs from the game server a client session ran on (or a dedicated server job), read in one
 * direction from a start time. Every page lists its logs oldest first; read back, each later page
 * holds logs from before the page ahead of it.
 */
const useClientSessionServerLogs = ({
  universeId,
  sessionId,
  jobId: explicitJobId,
  placeId: explicitPlaceId,
  startTimestampMs,
  direction = 'after',
  isEnabled = true,
  pageSize = DEFAULT_PAGE_SIZE,
  filter,
}: UseClientSessionServerLogsParams) => {
  const isDirectServerJob = explicitJobId !== undefined;
  const {
    data: sessionMetadata,
    error: sessionMetadataError,
    isError: isMetadataError,
    isSuccess: isMetadataSuccess,
  } = useClientSessionMetadata({
    universeId: isDirectServerJob ? undefined : universeId,
    sessionId: isDirectServerJob ? undefined : sessionId,
  });
  const jobId = isDirectServerJob ? explicitJobId : sessionMetadata?.jobId;
  const placeId = isDirectServerJob
    ? explicitPlaceId
    : sessionMetadata?.placeId === undefined
      ? undefined
      : Number(sessionMetadata.placeId);
  const isReadingBack = direction === 'before';
  const filterString = useMemo(() => {
    if (isReadingBack) {
      // The filter grammar has no strict comparison, so the read back ends a millisecond before
      // the start time rather than at it, which keeps the log at the start time from appearing
      // twice.
      return startTimestampMs === undefined
        ? undefined
        : logFilterToQuery({ ...filter, dateRange: { max: new Date(startTimestampMs - 1) } });
    }
    return logFilterToQuery(
      startTimestampMs === undefined
        ? { ...filter, dateRange: undefined }
        : { ...filter, dateRange: { min: new Date(startTimestampMs) } },
    );
  }, [filter, isReadingBack, startTimestampMs]);
  const hasServerIdentity = isDirectServerJob
    ? universeId != null &&
      universeId > 0 &&
      explicitJobId.length > 0 &&
      explicitPlaceId !== undefined &&
      explicitPlaceId > 0
    : universeId != null && universeId > 0 && sessionId != null && sessionId.length > 0;
  // From the server's start there is nothing before to read back.
  const canRead = !isReadingBack || startTimestampMs !== undefined;
  const isMetadataReady = isDirectServerJob || isMetadataSuccess || isMetadataError;

  return useInfiniteQuery({
    // The job and place come from session metadata (or the server job page), and belong in the key
    // so each server caches its own pages.
    queryKey: [
      'universe-observability',
      'client-session-server-logs',
      { universeId, sessionId, jobId, placeId, pageSize, direction, filter: filterString },
    ],
    queryFn: async ({ pageParam: pageToken, signal }) => {
      if (!isDirectServerJob && isMetadataError) {
        throw sessionMetadataError;
      }
      if (!universeId || !jobId || placeId === undefined) {
        return { logs: [], nextPageToken: undefined };
      }

      const response = await gameObservabilityApi.gameServersListGameServerLogs(
        {
          universeId,
          placeId,
          versionNumber: ANY_PLACE_VERSION,
          jobId,
          maxPageSize: pageSize,
          pageToken: pageToken || undefined,
          orderBy: isReadingBack ? 'message_timestamp desc' : 'message_timestamp asc',
          filter: filterString,
        },
        { signal },
      );

      const logs = (response.gameServerLogs ?? []).flatMap((log, logIndex) => {
        // The API marks both optional. A log without a timestamp has no place on the timeline and
        // one without a job can't be tied to the server, so both are dropped without being
        // reported as malformed.
        if (!log.messageTimestampMs || !log.jobId) {
          return [];
        }
        const parseResult = ServerLogSchema.safeParse(log);
        if (!parseResult.success) {
          console.error('Failed to parse server log response.', {
            error: parseResult.error,
            logIndex,
            pageToken: pageToken || undefined,
          });
          return [];
        }
        return [parseResult.data];
      });
      return {
        // A page read back arrives newest first.
        logs: isReadingBack ? logs.toReversed() : logs,
        nextPageToken: response.nextPageToken ?? undefined,
      };
    },
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    enabled: isEnabled && canRead && hasServerIdentity && isMetadataReady,
    retry: !isDirectServerJob && isMetadataError ? false : DEFAULT_RETRIES,
    staleTime: DEFAULT_STALE_TIME_MS,
  });
};

export default useClientSessionServerLogs;
