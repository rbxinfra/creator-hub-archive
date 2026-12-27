import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import useGameServerLogs from '../../../hooks/useGameServerLogs';
import useServerLogFilters from '../../../hooks/useServerLogFilters';
import ServerLogsListView from './ServerLogsListView';

export interface ServerLogsListProps {
  placeId?: number;
  jobId?: string;
  createTime?: Date;
  terminateTime?: Date;
  serverTimesReady: boolean;
}

const ServerLogsList: FunctionComponent<ServerLogsListProps> = ({
  placeId,
  jobId,
  createTime,
  terminateTime,
  serverTimesReady,
}) => {
  const filters = useServerLogFilters({ createTime, terminateTime });

  const logsQueryEnabled = filters.dateRangeSelection.preset !== 'all' || serverTimesReady;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading: isQueryLoading,
    isError,
  } = useGameServerLogs({
    placeId,
    jobId,
    filter: filters.logFilter,
    enabled: logsQueryEnabled,
  });

  const logs = useMemo(() => data?.pages.flatMap((page) => page.logs) ?? [], [data]);

  return (
    <ServerLogsListView
      filters={filters}
      query={{
        logs,
        fetchNextPage,
        hasNextPage,
        isLoading: isQueryLoading || !logsQueryEnabled,
        isError,
      }}
    />
  );
};

export default ServerLogsList;
