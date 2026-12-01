import type { FunctionComponent, PropsWithChildren } from 'react';
import { useCallback, useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type {
  ForecastRestartResponse,
  LaunchRestartResponse,
  ListRestartStatusesResponse,
  RestartsLaunchRestartRequest,
  RestartsLaunchRestartOperationRequest,
} from '@rbx/client-server-management-service/v1';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { restartsApi } from '../clients/serverManagementApi';
import useRestartStatuses, { getRestartStatusesQueryOptions } from '../hooks/useRestartStatuses';
import { hasRecheckedUniverseAccess } from '../hooks/useUniverseConfigurationAccessQuery';
import { GameInstanceV2StateContext, GameInstanceV2ActionsContext } from './GameInstanceContextV2';

const GameInstanceProviderV2: FunctionComponent<PropsWithChildren<object>> = ({ children }) => {
  const [forecastResult, setForecastResult] = useState<ForecastRestartResponse | undefined>(
    undefined,
  );
  const [isForecasting, setIsForecasting] = useState<boolean>(false);
  const [isLaunching, setIsLaunching] = useState<boolean>(false);
  const { gameDetails, canConfigure } = useCurrentGame();
  const gameId: number | undefined = useMemo(() => gameDetails?.id, [gameDetails]);
  const queryClient = useQueryClient();
  const { data: restartStatuses, isFetching: isFetchingStatus } = useRestartStatuses();

  const handleListRestartStatuses = useCallback(async (): Promise<ListRestartStatusesResponse> => {
    if (!gameId) {
      throw new Error('Game ID is required to list restart statuses');
    }
    if (canConfigure === false && !(await hasRecheckedUniverseAccess(queryClient, gameId))) {
      throw new Error('Universe edit access is required to list restart statuses');
    }

    try {
      return await queryClient.fetchQuery({
        ...getRestartStatusesQueryOptions(gameId, queryClient, canConfigure),
        staleTime: 0,
      });
    } catch (error) {
      throw new Error(
        `Failed to list restart statuses: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { cause: error },
      );
    }
  }, [gameId, canConfigure, queryClient]);

  const handleForecastRestart = useCallback(async (): Promise<ForecastRestartResponse> => {
    if (!gameId) {
      throw new Error('Game ID is required to forecast restart');
    }
    if (canConfigure === false && !(await hasRecheckedUniverseAccess(queryClient, gameId))) {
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
  }, [gameId, canConfigure, queryClient]);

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
          // Refresh even when only the provider is mounted, then let the shared query poll.
          void handleListRestartStatuses().catch(() => undefined);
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
