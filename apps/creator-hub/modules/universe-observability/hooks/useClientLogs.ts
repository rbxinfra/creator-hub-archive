import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { gameObservabilityApi } from '../clients/gameObservabilityApi';
import { ClientSessionLogSchema } from '../types/ClientSession';
import type { LogFilter } from '../types/Filters';
import { clientLogFilterToQuery, getSessionLogDateRange } from '../utils/logFilters';
import useClientSessionMetadata from './useClientSessionMetadata';

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_ORDER_BY = 'message_timestamp desc';
const DEFAULT_RETRIES = 3;
const DEFAULT_STALE_TIME_MS = 10 * 60 * 1000;

export type UseClientLogsParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly pageSize?: number;
  readonly orderBy?: string;
  readonly filter?: LogFilter;
  readonly enabled?: boolean;
};

// The job and place a session ran on come from session metadata rather than the caller, but they
// still belong in the key so each scope caches its own pages.
type ClientLogsQueryScope = {
  readonly jobId?: string;
  readonly placeId?: number;
};

export const getClientLogsQueryKey = ({
  universeId,
  sessionId,
  jobId,
  placeId,
  pageSize = DEFAULT_PAGE_SIZE,
  orderBy = DEFAULT_ORDER_BY,
  filter,
}: UseClientLogsParams & ClientLogsQueryScope) =>
  [
    'universe-observability',
    'client-logs',
    {
      universeId,
      sessionId,
      jobId,
      placeId,
      pageSize,
      orderBy,
      filter: clientLogFilterToQuery(filter),
    },
  ] as const;

const useClientLogs = ({
  universeId,
  sessionId,
  pageSize = DEFAULT_PAGE_SIZE,
  orderBy = DEFAULT_ORDER_BY,
  filter,
  enabled = true,
}: UseClientLogsParams) => {
  const {
    data: sessionMetadata,
    error: sessionMetadataError,
    isError: isMetadataError,
    isSuccess: isMetadataSuccess,
  } = useClientSessionMetadata({ universeId, sessionId });
  // Logs are much cheaper to fetch when the request names the job and place the session ran on, so
  // hold the first request until metadata settles.
  const jobId = sessionMetadata?.jobId;
  const placeId =
    sessionMetadata?.placeId === undefined ? undefined : Number(sessionMetadata.placeId);
  const startedTimeMs = sessionMetadata?.startedTime.getTime();
  const durationMilliseconds = sessionMetadata?.durationMilliseconds;
  const scopedFilter = useMemo<LogFilter | undefined>(() => {
    if (startedTimeMs === undefined || durationMilliseconds === undefined) {
      return filter;
    }
    return {
      ...filter,
      dateRange: getSessionLogDateRange(new Date(startedTimeMs), durationMilliseconds),
    };
  }, [durationMilliseconds, filter, startedTimeMs]);
  const filterString = useMemo(() => clientLogFilterToQuery(scopedFilter), [scopedFilter]);
  const hasSessionIdentity =
    universeId != null && universeId > 0 && sessionId != null && sessionId.length > 0;

  return useInfiniteQuery({
    queryKey: getClientLogsQueryKey({
      universeId,
      sessionId,
      jobId,
      placeId,
      pageSize,
      orderBy,
      filter: scopedFilter,
    }),
    queryFn: async ({ pageParam: pageToken, signal }) => {
      if (isMetadataError) {
        throw sessionMetadataError;
      }
      if (!universeId || !sessionId || !jobId || placeId === undefined) {
        return { logs: [], nextPageToken: undefined };
      }

      const response = await gameObservabilityApi.gameServersListClientLogs(
        {
          universeId,
          sessionId,
          jobId,
          placeId,
          maxPageSize: pageSize,
          pageToken: pageToken || undefined,
          orderBy,
          filter: filterString,
        },
        { signal },
      );

      return {
        logs: (response.clientLogs ?? []).flatMap((log, logIndex) => {
          const parseResult = ClientSessionLogSchema.safeParse(log);
          if (!parseResult.success) {
            console.error('Failed to parse client log response.', {
              error: parseResult.error,
              logIndex,
              pageToken: pageToken || undefined,
            });
            return [];
          }
          return [parseResult.data];
        }),
        nextPageToken: response.nextPageToken ?? undefined,
      };
    },
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    enabled: enabled && hasSessionIdentity && (isMetadataSuccess || isMetadataError),
    retry: isMetadataError ? false : DEFAULT_RETRIES,
    staleTime: DEFAULT_STALE_TIME_MS,
  });
};

export default useClientLogs;
