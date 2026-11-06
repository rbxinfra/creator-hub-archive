import type { FunctionComponent, PropsWithChildren } from 'react';
import { useCallback, useState, useMemo, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type {
  ForecastRestartResponse,
  LaunchRestartResponse,
  ListRestartStatusesResponse,
  RestartsLaunchRestartRequest,
  RestartsLaunchRestartOperationRequest,
} from '@rbx/client-server-management-service/v1';
import { RestartState } from '@rbx/client-server-management-service/v1';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { restartsApi } from '../clients/serverManagementApi';
import { POLLING_CONSTANTS } from '../constants';
import useUniverseConfigurationAccessQuery, {
  getUniverseConfigurationAccessQueryOptions,
} from '../hooks/useUniverseConfigurationAccessQuery';
import { GameInstanceV2StateContext, GameInstanceV2ActionsContext } from './GameInstanceContextV2';

const GameInstanceProviderV2: FunctionComponent<PropsWithChildren<object>> = ({ children }) => {
  const [forecastResult, setForecastResult] = useState<ForecastRestartResponse | undefined>(
    undefined,
  );
  const [restartStatuses, setRestartStatuses] = useState<ListRestartStatusesResponse | undefined>(
    undefined,
  );
  const [isForecasting, setIsForecasting] = useState<boolean>(false);
  const [isLaunching, setIsLaunching] = useState<boolean>(false);
  const [isFetchingStatus, setIsFetchingStatus] = useState<boolean>(false);
  const { gameDetails, canConfigure } = useCurrentGame();
  const gameId: number | undefined = useMemo(() => gameDetails?.id, [gameDetails]);
  const queryClient = useQueryClient();
  // Without edit access to the universe, the restart APIs return 403 (outside a read-only staff
  // role). `canConfigure` is false only when the universe configuration request was denied, which
  // is the same check that hides Server Management from the navigation, so skip requests that
  // would be rejected. That result is cached for the session, so re-check it once when Server
  // Management opens: a user given edit access since then gets the restart data without
  // reloading the page.
  useUniverseConfigurationAccessQuery(gameId, { enabled: canConfigure === false });
  // Resolves whether the re-check allows the restart requests. While it runs, wait for it rather
  // than failing, so callers get the data once access is confirmed. If it fails for another
  // reason, send the requests, the same as when the cached check failed.
  const hasRecheckedUniverseAccess = useCallback(async (): Promise<boolean> => {
    const accessQueryOptions = getUniverseConfigurationAccessQueryOptions(gameId);
    const { status, data } = queryClient.getQueryState(accessQueryOptions.queryKey) ?? {};
    if (status === 'success') {
      return data ?? true;
    }
    if (status === 'error') {
      return true;
    }
    try {
      // Joins the re-check already in flight instead of sending another one.
      return await queryClient.fetchQuery(accessQueryOptions);
    } catch {
      return true;
    }
  }, [gameId, queryClient]);

  const handleListRestartStatuses = useCallback(async (): Promise<ListRestartStatusesResponse> => {
    if (!gameId) {
      throw new Error('Game ID is required to list restart statuses');
    }
    if (canConfigure === false && !(await hasRecheckedUniverseAccess())) {
      throw new Error('Universe edit access is required to list restart statuses');
    }

    setIsFetchingStatus(true);
    try {
      const request = { universeId: gameId };
      const response = await restartsApi.restartsListRestartStatuses(request);
      setRestartStatuses(response);
      return response;
    } catch (error) {
      throw new Error(
        `Failed to list restart statuses: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { cause: error },
      );
    } finally {
      setIsFetchingStatus(false);
    }
  }, [gameId, canConfigure, hasRecheckedUniverseAccess]);

  const handleForecastRestart = useCallback(async (): Promise<ForecastRestartResponse> => {
    if (!gameId) {
      throw new Error('Game ID is required to forecast restart');
    }
    if (canConfigure === false && !(await hasRecheckedUniverseAccess())) {
      throw new Error('Universe edit access is required to forecast restart');
    }

    setIsForecasting(true);
    try {
      const request = { universeId: gameId };
      const response = await restartsApi.restartsForecastRestart(request);
      setForecastResult(response);
      return response;
    } catch (error) {
      throw new Error(
        `Failed to forecast restart: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { cause: error },
      );
    } finally {
      setIsForecasting(false);
    }
  }, [gameId, canConfigure, hasRecheckedUniverseAccess]);

  const handleLaunchRestart = useCallback(
    async (request: RestartsLaunchRestartRequest): Promise<LaunchRestartResponse> => {
      if (!gameId) {
        throw new Error('Game ID is required to launch restart');
      }

      setIsLaunching(true);
      try {
        const launchRequest: RestartsLaunchRestartOperationRequest = {
          universeId: gameId,
          restartsLaunchRestartRequest: request,
        };
        const response = await restartsApi.restartsLaunchRestart(launchRequest);
        if (response.id) {
          void handleListRestartStatuses();
        }
        return response;
      } catch (error) {
        throw new Error(
          `Failed to launch restart: ${error instanceof Error ? error.message : 'Unknown error'}`,
          { cause: error },
        );
      } finally {
        setIsLaunching(false);
      }
    },
    [gameId, handleListRestartStatuses],
  );

  useEffect(() => {
    const isRestartInProgress =
      !!restartStatuses?.restartStatuses &&
      Object.values(restartStatuses.restartStatuses).some((restart) =>
        Object.values(restart.placeRestartStatuses ?? {}).some(
          (placeStatus) =>
            placeStatus.state === RestartState.Delaying ||
            placeStatus.state === RestartState.Restarting,
        ),
      );

    if (isRestartInProgress) {
      const interval = setInterval(() => {
        void handleListRestartStatuses();
      }, POLLING_CONSTANTS.INTERVAL_MS);

      return () => clearInterval(interval);
    }
    return undefined;
  }, [restartStatuses, handleListRestartStatuses]);

  const actionsValue = useMemo(
    () => ({
      handleForecastRestart,
      handleLaunchRestart,
      handleListRestartStatuses,
    }),
    [handleForecastRestart, handleLaunchRestart, handleListRestartStatuses],
  );

  const stateValue = useMemo(
    () => ({
      forecastResult,
      restartStatuses,
      isForecasting,
      isLaunching,
      isFetchingStatus,
    }),
    [forecastResult, restartStatuses, isForecasting, isLaunching, isFetchingStatus],
  );

  return (
    <GameInstanceV2ActionsContext.Provider value={actionsValue}>
      <GameInstanceV2StateContext.Provider value={stateValue}>
        {children}
      </GameInstanceV2StateContext.Provider>
    </GameInstanceV2ActionsContext.Provider>
  );
};

export default GameInstanceProviderV2;
