import { keepPreviousData, useQuery } from '@tanstack/react-query';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import type { SaleLocationEnum } from '../helper/UnifiedFeeSystemConstants';

export interface CollectiblePublishingFeesInput {
  isBundle: boolean;
  targetId: number;
  quantity: number;
  publishingType: number;
  saleLocation: SaleLocationEnum;
  isResellable: boolean;
  isFree: boolean;
}

export interface UseGetCollectiblePublishingFeesParams extends CollectiblePublishingFeesInput {
  /** Defer the request until the inputs are valid (e.g. a limited item without a quantity yet). */
  enabled: boolean;
}

/**
 * Shared query-key factory so every call site (and any future cache invalidation) agrees on the
 * key shape. The key encodes every input that affects the fee.
 */
export const collectiblePublishingFeesKeys = {
  all: ['collectiblePublishingFees'] as const,
  fee: ({
    isBundle,
    targetId,
    quantity,
    publishingType,
    saleLocation,
    isResellable,
    isFree,
  }: CollectiblePublishingFeesInput) =>
    [
      ...collectiblePublishingFeesKeys.all,
      isBundle,
      targetId,
      quantity,
      publishingType,
      saleLocation,
      isResellable,
      isFree,
    ] as const,
};

/**
 * Fetches the collectible publishing fee for the given item configuration. The query key encodes
 * every input, so out-of-order responses are ignored (no manual latest-wins guard needed). While a
 * new configuration is in flight, the previously fetched fee is kept as placeholder data to avoid
 * the amount flashing empty on each edit; callers should not read the result while the query is
 * disabled, since the placeholder then reflects a stale configuration.
 */
export function useGetCollectiblePublishingFees({
  isBundle,
  targetId,
  quantity,
  publishingType,
  saleLocation,
  isResellable,
  isFree,
  enabled,
}: UseGetCollectiblePublishingFeesParams) {
  return useQuery({
    queryKey: collectiblePublishingFeesKeys.fee({
      isBundle,
      targetId,
      quantity,
      publishingType,
      saleLocation,
      isResellable,
      isFree,
    }),
    queryFn: async () => {
      // TODO @mryumae: durables - pass wear time to getCollectiblePublishingFees
      const response = await itemconfigurationClient.getCollectiblePublishingFees(
        isBundle,
        targetId,
        quantity,
        publishingType,
        saleLocation,
        isResellable,
        isFree,
      );
      return response ?? null;
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}
