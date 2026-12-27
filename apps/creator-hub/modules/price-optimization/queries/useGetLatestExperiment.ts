import { useMemo } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { ExperimentState } from '@rbx/client-price-experimentation-api/v1';
import priceExperimentationApi from '@modules/clients/priceExperimentation';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { isExperimentPolling } from '../helpers/experimentUtils';
import {
  currentExperimentQueryKey,
  lastCompletedExperimentQueryKey,
  pollingInterval,
  queryRetry,
  rootQueryKey,
  staleTime,
} from './constants';

type Parameters = {
  universeId?: number;
  completed?: boolean;
  enabled?: boolean;
};

export function useGetLatestExperiment({
  universeId,
  completed = false,
  enabled = true,
}: Parameters = {}) {
  const { gameDetails } = useCurrentGame();
  const gameUniverseId = gameDetails && gameDetails.id ? gameDetails.id : undefined;
  const effectiveUniverseId = universeId ?? gameUniverseId;

  const queryKey = useMemo(
    () => [
      rootQueryKey,
      effectiveUniverseId,
      completed ? lastCompletedExperimentQueryKey : currentExperimentQueryKey,
    ],
    [effectiveUniverseId, completed],
  );

  const { data, isPending, isLoading, isError } = useQuery({
    queryKey,
    queryFn:
      effectiveUniverseId !== undefined
        ? async () => {
            const response = await priceExperimentationApi.listExperiments({
              universeId: effectiveUniverseId,
              state: completed ? ExperimentState.Completed : undefined,
              limit: 1,
            });
            if (response.data.length === 0) {
              return null;
            }
            return response.data[0];
          }
        : skipToken,
    refetchInterval: ({ state }) => {
      const experiment = state.data;
      // Poll and refetch for certain holdout completion states
      if (isExperimentPolling(experiment?.state)) {
        return pollingInterval;
      }
      return false;
    },
    enabled: !!effectiveUniverseId && enabled,
    staleTime,
    retry: queryRetry,
    refetchOnWindowFocus: true,
  });

  return {
    universeId: effectiveUniverseId,
    latestExperiment: data,
    isLoading: isPending || !effectiveUniverseId,
    isInitialLoading: isLoading, // Keeping v4 interface until later refactor
    isError,
  } as const;
}
