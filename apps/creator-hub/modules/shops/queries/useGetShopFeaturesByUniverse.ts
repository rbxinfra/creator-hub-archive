import { skipToken, useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { GetFeaturesByScopeResponse } from '@rbx/client-shops-api/v1';
import shopsApiClient from '@modules/clients/shops';
import { DEFAULT_RETRIES, DEFAULT_STALE_TIME, shopsKeys } from './constants';

type Options<TData = GetFeaturesByScopeResponse> = Omit<
  UseQueryOptions<GetFeaturesByScopeResponse, Error, TData>,
  'queryKey' | 'queryFn'
>;

export function useGetShopFeaturesByUniverse<TData = GetFeaturesByScopeResponse>(
  universeId: number | undefined,
  options: Options<TData> = {},
) {
  return useQuery({
    queryKey: shopsKeys.featuresByUniverse(universeId),
    queryFn:
      universeId !== undefined
        ? ({ signal }) => shopsApiClient.getShopFeaturesByScope('Universe', universeId, { signal })
        : skipToken,
    retry: DEFAULT_RETRIES,
    staleTime: DEFAULT_STALE_TIME,
    ...options,
    enabled: !!universeId && universeId > 0 && (options.enabled ?? true),
  });
}
