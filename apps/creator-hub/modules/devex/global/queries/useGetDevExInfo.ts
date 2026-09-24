import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import economyClient, { type GetDevExInfoResponse } from '@modules/clients/economy';

const DEVEX_INFO_STALE_TIME_MS = 5 * 60 * 1000;

type Options = Omit<UseQueryOptions<GetDevExInfoResponse>, 'queryKey' | 'queryFn'>;

export function useGetDevExInfo(options: Options = {}) {
  return useQuery({
    queryKey: ['devex', 'info'] as const,
    queryFn: () => economyClient.getDeveloperExchangeInfo(),
    retry: false,
    staleTime: DEVEX_INFO_STALE_TIME_MS,
    ...options,
  });
}
