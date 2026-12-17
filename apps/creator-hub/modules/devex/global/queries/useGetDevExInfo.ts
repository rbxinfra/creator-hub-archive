import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import economyClient, { type GetDevExInfoResponse } from '@modules/clients/economy';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';

const DEVEX_INFO_STALE_TIME_MS = 5 * 60 * 1000;

type Options = Omit<UseQueryOptions<GetDevExInfoResponse | null>, 'queryKey' | 'queryFn'>;

/** Resolves to `null` when the user isn't eligible for DevEx (403), so every consumer reuses the denial. */
export function useGetDevExInfo(options: Options = {}) {
  return useQuery({
    queryKey: ['devex', 'info'] as const,
    queryFn: async () => {
      try {
        return await economyClient.getDeveloperExchangeInfo();
      } catch (error) {
        if (getResponseFromError(error)?.status === StatusCodes.FORBIDDEN) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: DEVEX_INFO_STALE_TIME_MS,
    ...options,
  });
}
