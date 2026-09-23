import { useMemo } from 'react';
import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { rateLimitBackoff } from '@modules/monetization-shared/retry';
import type { ManagedProductReference } from '../types';
import { DEFAULT_RETRIES, managedPricingProductTransactionVolumeKeys } from './constants';
import {
  loadProductTransactionVolumes,
  type ProductTransactionVolumesByIdentity,
} from './loadProductTransactionVolumes';

type UseBatchGetProductTransactionVolumesParams = {
  universeId: number;
  products: ManagedProductReference[];
};

type Options<TData = ProductTransactionVolumesByIdentity> = Omit<
  UseQueryOptions<ProductTransactionVolumesByIdentity, Error, TData>,
  'queryKey' | 'queryFn' | 'staleTime'
>;

export function useBatchGetProductTransactionVolumes<TData = ProductTransactionVolumesByIdentity>(
  { universeId, products }: UseBatchGetProductTransactionVolumesParams,
  options: Options<TData> = {},
) {
  const queryKey = useMemo(
    () => managedPricingProductTransactionVolumeKeys.batch(universeId, products),
    [universeId, products],
  );
  const normalizedProducts = queryKey[4];

  return useQuery({
    queryKey,
    queryFn: ({ signal, client: queryClient }) =>
      loadProductTransactionVolumes({
        queryClient,
        universeId,
        products: normalizedProducts,
        signal,
      }),
    retry: DEFAULT_RETRIES,
    retryDelay: (_, error) => rateLimitBackoff(error),
    // Batch data is derived, per-product timestamps control freshness.
    staleTime: 0,
    gcTime: 0,
    ...options,
    enabled: universeId > 0 && normalizedProducts.length > 0 && (options.enabled ?? true),
  });
}
