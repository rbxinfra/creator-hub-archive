import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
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
  // oxlint-disable typescript/no-non-null-assertion -- guaranteed by enabled
  return useQuery({
    queryKey: shopsKeys.featuresByUniverse(universeId!),
    queryFn: ({ signal }) =>
      shopsApiClient.getShopFeaturesByScope('Universe', universeId!, { signal }),
    retry: DEFAULT_RETRIES,
    staleTime: DEFAULT_STALE_TIME,
    ...options,
    enabled: !!universeId && universeId > 0 && (options.enabled ?? true),
  });
}
