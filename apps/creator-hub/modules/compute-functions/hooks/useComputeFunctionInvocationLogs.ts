import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { GameServerLog as ApiServerLog } from '@rbx/client-server-management-service/v1';
import type { GameServerLog } from '@modules/server-management/types/GameServerLog';
import type { GameServerLogFilters } from '@modules/server-management/types/GameServerLogControls';
import { logFilterToQuery, mapApiServerLog } from '@modules/server-management/utils/gameServerLogs';
import computeFunctionInvocationsApi from '../clients/computeFunctionInvocationsClient';
import { InvocationLogsPageSize } from '../constants/computeFunctionConstants';

const DefaultOrderBy = 'message_timestamp desc';

const mapInvocationLogs = (logs: ApiServerLog[]): GameServerLog[] =>
  logs
    .filter((log): log is ApiServerLog & { messageTimestampMs: Date } => !!log.messageTimestampMs)
    // The API fills place fields with placeholders, so clear them; they aren't a real place.
    .map((log) => ({ ...mapApiServerLog(log), placeId: '', placeVersion: '' }));

type UseComputeFunctionInvocationLogsParams = {
  universeId: number | undefined;
  assetId: number | undefined;
  jobId: string | undefined;
  filter?: GameServerLogFilters;
  enabled?: boolean;
};

const useComputeFunctionInvocationLogs = ({
  universeId,
  assetId,
  jobId,
  filter,
  enabled = true,
}: UseComputeFunctionInvocationLogsParams) => {
  const filterString = useMemo(() => (filter ? logFilterToQuery(filter) : undefined), [filter]);

  return useInfiniteQuery({
    queryKey: ['computeFunctions', 'invocationLogs', { universeId, assetId, jobId, filterString }],
    queryFn: async ({ pageParam: pageToken, signal }) => {
      const response = await computeFunctionInvocationsApi.listInvocationLogs(
        {
          universeId: universeId ?? 0,
          assetId: assetId ?? 0,
          jobId: jobId ?? '',
          maxPageSize: InvocationLogsPageSize,
          pageToken: pageToken || undefined,
          orderBy: DefaultOrderBy,
          filter: filterString,
        },
        { signal },
      );
      return { logs: mapInvocationLogs(response.logs), nextPageToken: response.nextPageToken };
    },
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    enabled: enabled && universeId != null && assetId != null && !!jobId,
  });
};

export default useComputeFunctionInvocationLogs;
