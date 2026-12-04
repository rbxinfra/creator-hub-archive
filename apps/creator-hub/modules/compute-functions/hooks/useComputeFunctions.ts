import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import {
  createComputeFunction,
  listUniverseComputeFunctions,
  updateComputeFunction,
} from '../clients/computeFunctionsClient';
import type {
  ComputeFunctionBundle,
  ComputeFunctionCreator,
  ComputeFunctionListItem,
} from '../types/ComputeFunction';

export const getComputeFunctionsQueryKey = (universeId: number | undefined) =>
  ['computeFunctions', universeId] as const;

export const getComputeFunctionDetailsQueryKey = (assetId: number | undefined) =>
  ['computeFunctions', 'details', assetId] as const;

/** The universe's owner, which also owns its compute functions. */
export const useComputeFunctionCreator = (): ComputeFunctionCreator | null => {
  const { gameDetails } = useCurrentGame();
  const creatorId = gameDetails?.creator?.id;
  if (creatorId == null) {
    return null;
  }
  return gameDetails?.creator?.type === 'Group' ? { groupId: creatorId } : { userId: creatorId };
};

export const useComputeFunctionsQuery = (universeId: number | undefined, enabled: boolean) => {
  const creator = useComputeFunctionCreator();
  const groupId = creator && 'groupId' in creator ? creator.groupId : undefined;
  return useQuery({
    queryKey: getComputeFunctionsQueryKey(universeId),
    queryFn: () => listUniverseComputeFunctions(universeId ?? 0, groupId),
    enabled: enabled && universeId != null && creator != null,
  });
};

export const useCreateComputeFunctionMutation = (universeId: number | undefined) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      name: string;
      creator: ComputeFunctionCreator;
      bundle: ComputeFunctionBundle;
    }) => createComputeFunction(params),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: getComputeFunctionsQueryKey(universeId) }),
  });
};

export const useUpdateComputeFunctionMutation = (universeId: number | undefined) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { assetId: number; bundle: ComputeFunctionBundle }) =>
      updateComputeFunction(params),
    // Use the bundle we just uploaded instead of downloading it again. Cancel any list fetch
    // that started before the save so it can't overwrite this with the previous bundle.
    onSuccess: async (version, { assetId, bundle }) => {
      await queryClient.cancelQueries({ queryKey: getComputeFunctionsQueryKey(universeId) });
      queryClient.setQueryData<ComputeFunctionListItem[]>(
        getComputeFunctionsQueryKey(universeId),
        (items) =>
          items?.map((item) => (item.assetId === assetId ? { ...item, bundle, version } : item)),
      );
      return queryClient.invalidateQueries({
        queryKey: getComputeFunctionDetailsQueryKey(assetId),
      });
    },
  });
};
