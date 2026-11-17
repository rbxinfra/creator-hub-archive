import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import type {
  GameServerLog as ApiServerLog,
  ListGameServerLogsResponse,
} from '@rbx/client-server-management-service/v1';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { serverManagementApi } from '../clients/serverManagementApi';
import { LOGS_QUERY_CONSTANTS } from '../constants';
import type { GameServerLog } from '../types/GameServerLog';
import type { GameServerLogFilters } from '../types/GameServerLogControls';
import { logFilterToQuery, mapApiServerLog } from '../utils/gameServerLogs';

function mapResponseLogs(response: ListGameServerLogsResponse): GameServerLog[] {
  return (response.gameServerLogs ?? [])
    .filter(
      (log: ApiServerLog): log is ApiServerLog & { messageTimestampMs: Date; jobId: string } =>
        !!log.messageTimestampMs && !!log.jobId,
    )
    .map((log) => mapApiServerLog(log));
}

type UseGameServerLogsParams = {
  placeId: number | undefined;
  jobId: string | undefined;
  versionNumber?: string;
  orderBy?: string;
  pageSize?: number;
  filter?: GameServerLogFilters;
  enabled?: boolean;
};

const useGameServerLogs = ({
  placeId,
  jobId,
  versionNumber = '*',
  orderBy = 'message_timestamp desc',
  pageSize = LOGS_QUERY_CONSTANTS.DEFAULT_PAGE_SIZE,
  filter,
  enabled = true,
}: UseGameServerLogsParams) => {
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;

  const filterString = useMemo(() => {
    if (filter) {
      return logFilterToQuery(filter);
    }
    return undefined;
  }, [filter]);

  return useInfiniteQuery({
    queryKey: [
      'server-management',
      'game-server-logs',
      { universeId, placeId, jobId, versionNumber, orderBy, filterString, pageSize },
    ],
    queryFn: async ({ pageParam: pageToken, signal }) => {
      if (!universeId || !placeId || !jobId) {
        return { logs: [], nextPageToken: undefined };
      }
      const response = await serverManagementApi.gameServersListGameServerLogs(
        {
          universeId,
          placeId,
          versionNumber,
          jobId,
          maxPageSize: pageSize,
          pageToken: pageToken || undefined,
          orderBy,
          filter: filterString,
        },
        { signal },
      );
      return {
        logs: mapResponseLogs(response),
        nextPageToken: response.nextPageToken ?? undefined,
      };
    },
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage?.nextPageToken,
    retry: LOGS_QUERY_CONSTANTS.DEFAULT_RETRIES,
    staleTime: LOGS_QUERY_CONSTANTS.DEFAULT_STALE_TIME_MS,
    enabled: enabled && !!universeId && !!placeId && !!jobId,
  });
};

export default useGameServerLogs;
