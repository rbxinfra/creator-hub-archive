import { useQuery } from '@tanstack/react-query';
import type { RobloxCatalogApiCatalogSearchDetailedResponseItem as CatalogSearchItem } from '@rbx/client-catalog/v1';
import {
  V1SearchItemsDetailsGetCreatorTypeEnum as SearchCreatorType,
  V1SearchItemsDetailsGetLimitEnum as SearchLimit,
  V1SearchItemsDetailsGetSortTypeEnum as SearchSortType,
} from '@rbx/client-catalog/v1';
import { useAuthentication } from '@modules/authentication/providers';
import catalogClient from '@modules/clients/catalog';
import type { CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import type { Asset } from '@modules/miscellaneous/common';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import getAssetTypeFromId from '../utils/getAssetTypeFromId';
import useDebouncedValue from './useDebouncedValue';

const SEARCH_STALE_TIME_MS = 60 * 1000;
export const SEARCH_DEBOUNCE_MS = 250;

export type TMarketplaceItem = {
  targetType: Extract<CreatorLinkTargetType, 'asset' | 'bundle'>;
  targetId: string;
  name?: string;
  assetType?: Asset;
};

// The catalog API returns itemType as a string ("Asset", "Bundle") despite the numeric generated enum.
const getTargetType = (itemType: unknown): TMarketplaceItem['targetType'] | undefined => {
  if (itemType === 'Asset' || itemType === 1) {
    return 'asset';
  }
  if (itemType === 'Bundle' || itemType === 2) {
    return 'bundle';
  }
  return undefined;
};

const toMarketplaceItem = (item: CatalogSearchItem): TMarketplaceItem[] => {
  const targetType = getTargetType(item.itemType);
  if (targetType === undefined || item.id === undefined) {
    return [];
  }
  return [
    {
      targetType,
      targetId: String(item.id),
      name: item.name,
      assetType:
        targetType === 'asset' && typeof item.assetType === 'number'
          ? getAssetTypeFromId(item.assetType)
          : undefined,
    },
  ];
};

export default function useMarketplaceItemSearch(keyword: string) {
  const { user } = useAuthentication();
  const group = useCurrentGroup();
  const debouncedKeyword = useDebouncedValue(keyword.trim(), SEARCH_DEBOUNCE_MS);

  const creatorType = group ? SearchCreatorType.NUMBER_2 : SearchCreatorType.NUMBER_1;
  const creatorTargetId = group?.id ?? user?.id;

  const { data, error, isFetching } = useQuery({
    queryKey: ['marketplace-item-search', creatorType, creatorTargetId, debouncedKeyword],
    queryFn: async () => {
      if (creatorTargetId === undefined) {
        return [];
      }
      const response = await catalogClient.getItems({
        creatorType,
        creatorTargetId,
        keyword: debouncedKeyword === '' ? undefined : debouncedKeyword,
        limit: SearchLimit.NUMBER_30,
        // Newest first: the default relevance sort drops many of a creator's keyword matches on sitetest.
        sortType: SearchSortType.NUMBER_3,
      });
      return (response.data ?? []).flatMap(toMarketplaceItem);
    },
    enabled: creatorTargetId !== undefined,
    staleTime: SEARCH_STALE_TIME_MS,
  });

  return {
    data,
    error,
    isFetching,
    isDebouncing: debouncedKeyword !== keyword.trim(),
  };
}
