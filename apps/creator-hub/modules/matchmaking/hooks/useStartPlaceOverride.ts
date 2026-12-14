import type { QueryClient } from '@tanstack/react-query';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DataStoreLocation,
  GetStartPlaceOverrideResponse,
  TestStartPlaceOverrideResponse,
} from '@rbx/client-matchmaking-api/v1';
import { matchmakingClient } from '@modules/react-query/matchmaking/matchmakingRequests';

export type StartPlaceTestOutcome = {
  userId: number;
  // Missing when testing this user failed.
  response?: TestStartPlaceOverrideResponse;
};

export const getStartPlaceOverrideQueryKey = (universeId: number) =>
  ['matchmaking', 'startPlaceOverride', universeId] as const;

export const startPlaceOverrideQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getStartPlaceOverrideQueryKey(universeId),
    queryFn: () => matchmakingClient.getStartPlaceOverride({ universeId }),
  });

export function useStartPlaceOverrideQuery(universeId: number) {
  return useQuery(startPlaceOverrideQueryOptions(universeId));
}

// Changes return no settings, so apply the change to the cache before refreshing. Otherwise a
// failed refresh would keep showing the settings from before the change.
const applyChangeAndRefresh = (
  queryClient: QueryClient,
  universeId: number,
  applyChange: (
    previous: GetStartPlaceOverrideResponse | undefined,
  ) => GetStartPlaceOverrideResponse | undefined,
) => {
  const { queryKey } = startPlaceOverrideQueryOptions(universeId);
  queryClient.setQueryData(queryKey, applyChange);
  return queryClient.invalidateQueries({ queryKey });
};

export type StartPlaceSettings = {
  dataStoreLocation: DataStoreLocation;
  // Saving without it clears the saved place for new players.
  newPlayerPlaceId?: number;
};

export function useSetStartPlaceOverrideMutation(universeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dataStoreLocation, newPlayerPlaceId }: StartPlaceSettings) =>
      matchmakingClient.setStartPlaceOverride({
        universeId,
        setStartPlaceOverrideRequestBody: {
          dataStoreLocation,
          ...(newPlayerPlaceId ? { newPlayerPlaceId } : {}),
        },
      }),
    onSuccess: (_response, { dataStoreLocation, newPlayerPlaceId }) =>
      applyChangeAndRefresh(queryClient, universeId, (previous) => ({
        dataStoreLocation,
        newPlayerPlaceId,
        // The backend creates new settings turned off and keeps the on/off state when updating one.
        enabled: previous?.dataStoreLocation ? previous.enabled : false,
      })),
  });
}

export function useSetStartPlaceOverrideEnabledMutation(universeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      matchmakingClient.setStartPlaceOverrideEnabled({
        universeId,
        setStartPlaceOverrideEnabledRequestBody: { enabled },
      }),
    onSuccess: (_response, enabled) =>
      applyChangeAndRefresh(queryClient, universeId, (previous) =>
        previous ? { ...previous, enabled } : previous,
      ),
  });
}

export function useDeleteStartPlaceOverrideMutation(universeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => matchmakingClient.deleteStartPlaceOverride({ universeId }),
    onSuccess: () => applyChangeAndRefresh(queryClient, universeId, () => ({})),
  });
}

export function useTestStartPlaceOverrideMutation(universeId: number) {
  return useMutation({
    mutationFn: (userIds: number[]) =>
      Promise.all(
        userIds.map(async (userId): Promise<StartPlaceTestOutcome> => {
          try {
            return {
              userId,
              response: await matchmakingClient.testStartPlaceOverride({ universeId, userId }),
            };
          } catch {
            // Show the other users' results even when one of them fails.
            return { userId };
          }
        }),
      ),
  });
}
