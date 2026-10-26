import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { Divider, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { DEFAULT_VALUES, POLLING_CONSTANTS } from '../../constants';
import useGameServers from '../../hooks/useGameServers';
import { seedServerSummary } from '../../hooks/useServerSummary';
import { useServerType } from '../../providers/ServerTypeContext';
import ServerLogsList from './ServerLogsList/ServerLogsList';
import ServerPlayersList from './ServerPlayersList';

enum ServerDetailsTabs {
  Logs = 'Logs',
  Players = 'Players',
}

const isServerDetailsTab = (value: string): value is ServerDetailsTabs =>
  Object.values<string>(ServerDetailsTabs).includes(value);

const queryValueAsString = (value: string | string[] | undefined): string | undefined => {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
};

const resolveActiveTab = (tabParam: string | undefined): ServerDetailsTabs => {
  if (tabParam === ServerDetailsTabs.Players) {
    return ServerDetailsTabs.Players;
  }
  return ServerDetailsTabs.Logs;
};

const arePlayerIdsEqual = (a: number[] | null, b: number[] | null): boolean => {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  const set = new Set(a);
  return b.every((id) => set.has(id));
};

const keepSameTime =
  (next: Date | undefined) =>
  (prev: Date | undefined): Date | undefined =>
    prev?.getTime() === next?.getTime() ? prev : next;

// widens the log query window to tolerate clock skew between game servers and the logs backend
const CLOCK_SKEW_PADDING_MS = 5 * 60 * 1000;

const offsetTime = (time: Date | undefined, offsetMs: number): Date | undefined =>
  time ? new Date(time.getTime() + offsetMs) : undefined;

const ServerDetailsPage: FunctionComponent = () => {
  const { translate } = useTranslation();
  const router = useRouter();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { fetchGameServers, error: gameServersError } = useGameServers();
  const { setServerType } = useServerType();
  const { gameDetails } = useCurrentGame();
  const queryClient = useQueryClient();
  const universeId = gameDetails?.id;

  const [playerIds, setPlayerIds] = useState<number[] | null>(null);
  const [createTime, setCreateTime] = useState<Date | undefined>(undefined);
  const [terminateTime, setTerminateTime] = useState<Date | undefined>(undefined);
  const [serverTimesReady, setServerTimesReady] = useState(false);

  const { placeId: queryPlaceId, jobId: queryJobId } = router.query;
  const rawPlaceId = Array.isArray(queryPlaceId) ? queryPlaceId[0] : queryPlaceId;
  const rawJobId = Array.isArray(queryJobId) ? queryJobId[0] : queryJobId;
  const placeId = rawPlaceId != null && rawPlaceId !== '' ? parseInt(rawPlaceId, 10) : undefined;
  const jobId = rawJobId != null && rawJobId !== '' ? rawJobId : undefined;

  const activeTab = resolveActiveTab(queryValueAsString(router.query.tab));

  const fetchServer = useCallback(async () => {
    if (!placeId || !jobId) {
      return;
    }

    const serversResponse = await fetchGameServers(placeId, undefined, { search: jobId });

    if (serversResponse && serversResponse.length > 0) {
      const server = serversResponse[0];
      const nextPlayerIds = server.playerIds;
      setPlayerIds((prev) => (arePlayerIdsEqual(prev, nextPlayerIds) ? prev : nextPlayerIds));
      // the mapper falls back to a shared module-load Date when the API omits createTime
      setCreateTime(
        keepSameTime(
          server.createTime === DEFAULT_VALUES.CREATE_TIME
            ? undefined
            : offsetTime(server.createTime, -CLOCK_SKEW_PADDING_MS),
        ),
      );
      setTerminateTime(
        keepSameTime(offsetTime(server.terminateTime ?? undefined, CLOCK_SKEW_PADDING_MS)),
      );
      setServerType(server.serverType);
      // header reads useServerSummary; keep that cache warm on deep link
      if (universeId !== undefined) {
        seedServerSummary(
          queryClient,
          { universeId, placeId, jobId },
          {
            jobId: server.jobId,
            serverType: server.serverType,
            status: server.status,
            isShutdown: server.isShutdown,
          },
        );
      }
    } else if (serversResponse) {
      setPlayerIds((prev) => prev ?? []);
    }
    // null means the lookup was skipped or superseded; errors resolve to []
    if (serversResponse) {
      setServerTimesReady(true);
    }
  }, [fetchGameServers, jobId, placeId, queryClient, setServerType, universeId]);

  // defer to next tick so setState inside fetchServer isn't synchronous in the effect body
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchServer();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchServer]);

  useEffect(() => {
    if (!placeId) {
      return undefined;
    }
    const interval = setInterval(() => {
      void fetchServer();
    }, POLLING_CONSTANTS.INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchServer, placeId]);

  useEffect(() => {
    if (activeTab !== ServerDetailsTabs.Players) {
      return;
    }
    unifiedLogger.logImpressionEvent({
      eventName: 'ServerDetails.PlayersTab.PageView',
      parameters: {
        placeId: placeId != null ? String(placeId) : '',
        jobId: jobId ?? '',
      },
    });
  }, [activeTab, placeId, jobId, unifiedLogger]);

  const handleTabChange = useCallback(
    (value: string) => {
      if (!isServerDetailsTab(value) || value === activeTab) {
        return;
      }
      void router.replace(
        { pathname: router.pathname, query: { ...router.query, tab: value } },
        undefined,
        { shallow: true },
      );
    },
    [activeTab, router],
  );

  const tabContents = useMemo(
    () => ({
      [ServerDetailsTabs.Logs]: (
        <ServerLogsList
          placeId={placeId}
          jobId={jobId}
          createTime={createTime}
          terminateTime={terminateTime}
          serverTimesReady={serverTimesReady}
        />
      ),
      [ServerDetailsTabs.Players]: (
        <ServerPlayersList playerIds={playerIds} gameServersError={gameServersError} />
      ),
    }),
    [placeId, jobId, createTime, terminateTime, serverTimesReady, playerIds, gameServersError],
  );

  return (
    <Tabs
      value={activeTab}
      onValueChange={handleTabChange}
      fitBehavior='Fit'
      size='Medium'
      variant='Inlined'>
      <TabsList>
        {Object.values(ServerDetailsTabs).map((type) => (
          <TabsTrigger key={type} value={type} className='padding-medium'>
            {translate(`ServerDetailsPage.Label.${type}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <Divider className='margin-bottom-small' />
      {Object.values(ServerDetailsTabs).map((type) => (
        <TabsContent key={type} value={type}>
          {tabContents[type]}
        </TabsContent>
      ))}
    </Tabs>
  );
};

export default ServerDetailsPage;
