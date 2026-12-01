import type { QueryClient } from '@tanstack/react-query';
import { queryOptions, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListRestartStatusesResponse } from '@rbx/client-server-management-service/v1';
import { RestartState } from '@rbx/client-server-management-service/v1';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { restartsApi } from '../clients/serverManagementApi';
import { POLLING_CONSTANTS } from '../constants';
import useUniverseConfigurationAccessQuery, {
  hasRecheckedUniverseAccess,
} from './useUniverseConfigurationAccessQuery';

export const getRestartStatusesQueryKey = (universeId: number | undefined) =>
  ['server-management', 'restart-statuses', universeId] as const;

export const getRestartStatusesQueryOptions = (
  universeId: number | undefined,
  queryClient: QueryClient,
  canConfigure: boolean | null | undefined,
) =>
  queryOptions({
    queryKey: getRestartStatusesQueryKey(universeId),
    queryFn: universeId
      ? async () => {
          if (
            canConfigure === false &&
            !(await hasRecheckedUniverseAccess(queryClient, universeId))
          ) {
            throw new Error('Universe edit access is required to list restart statuses');
          }
          return restartsApi.restartsListRestartStatuses({ universeId });
        }
      : skipToken,
    staleTime: POLLING_CONSTANTS.INTERVAL_MS,
    gcTime: 0,
    retry: false,
  });

const hasActiveRestart = (statuses: ListRestartStatusesResponse | undefined) =>
  Object.values(statuses?.restartStatuses ?? {}).some((restart) =>
    Object.values(restart.placeRestartStatuses ?? {}).some(
      ({ state }) => state === RestartState.Delaying || state === RestartState.Restarting,
    ),
  );

/**
 * Shares requests and status between the provider and activity card. The provider polls active
 * restarts even when the card is unmounted; only the card polls idle history. Their intervals are
 * mutually exclusive, so mounting both never adds a second poller.
 */
const useRestartStatuses = ({ pollWhileIdle = false } = {}) => {
  const { gameDetails, canConfigure, isLoadingGame } = useCurrentGame();
  const universeId = gameDetails?.id;
  const queryClient = useQueryClient();
  useUniverseConfigurationAccessQuery(universeId, { enabled: canConfigure === false });
  const cachedStatuses = queryClient.getQueryData<ListRestartStatusesResponse>(
    getRestartStatusesQueryKey(universeId),
  );

  return useQuery({
    ...getRestartStatusesQueryOptions(universeId, queryClient, canConfigure),
    enabled: !isLoadingGame && !!universeId && (pollWhileIdle || hasActiveRestart(cachedStatuses)),
    refetchInterval: (query) =>
      hasActiveRestart(query.state.data) !== pollWhileIdle ? POLLING_CONSTANTS.INTERVAL_MS : false,
  });
};

export default useRestartStatuses;
