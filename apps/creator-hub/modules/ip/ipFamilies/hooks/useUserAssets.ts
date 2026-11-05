import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRobloxAuthentication } from '@rbx/auth';
import {
  CreatorInventoryAssetType,
  CreatorInventorySourceType,
  searchCreatorInventoryItems,
} from '@modules/clients/creatorInventory';
import {
  buildCreatorInventoryScope,
  buildCreatorInventorySearchFilter,
  mapCreatorInventoryItem,
} from '@modules/creations/contentManager/developmentItems/developmentItemsInventoryUtils';
import { SupportedRobloxAssetTypeEnum } from '../constants';
import { SEARCH_USER_ASSETS } from '../queryKeys';

export type UserAsset = {
  assetId: number;
  name: string;
};

// Caps the number of paginated requests made for a single search.
const MAX_ASSETS = 2000;
const PAGE_SIZE = 1000;
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_STALE_TIME_MS = 30_000;

const assetTypeToCreatorInventoryAssetType: Record<
  SupportedRobloxAssetTypeEnum,
  CreatorInventoryAssetType
> = {
  [SupportedRobloxAssetTypeEnum.Image]: CreatorInventoryAssetType.Image,
  [SupportedRobloxAssetTypeEnum.Decal]: CreatorInventoryAssetType.Decal,
  [SupportedRobloxAssetTypeEnum.Mesh]: CreatorInventoryAssetType.Mesh,
  [SupportedRobloxAssetTypeEnum.MeshPart]: CreatorInventoryAssetType.MeshPart,
};

const useDebouncedValue = <T>(value: T, delayMs: number): T => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
};

/** Searches the user's uploaded assets with the same Creator Inventory search as Development Items. */
export const useSearchAssets = (assetType: SupportedRobloxAssetTypeEnum, keyword: string) => {
  const { user } = useRobloxAuthentication();
  const query = useDebouncedValue(keyword.trim(), SEARCH_DEBOUNCE_MS);
  const scope = buildCreatorInventoryScope(user?.id, undefined);

  return useQuery<UserAsset[]>({
    queryKey: SEARCH_USER_ASSETS(user?.id, assetType, query),
    enabled: scope != null,
    // Only keep results across keyword changes; another asset type's assets must not stay selectable.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === assetType ? previousData : undefined,
    staleTime: SEARCH_STALE_TIME_MS,
    queryFn: async ({ signal }): Promise<UserAsset[]> => {
      if (scope == null) {
        throw new Error('A user is required to search assets.');
      }

      const filter = buildCreatorInventorySearchFilter(
        scope,
        [assetTypeToCreatorInventoryAssetType[assetType]],
        CreatorInventorySourceType.Created,
      );
      const results: UserAsset[] = [];
      let pageToken: string | undefined;

      do {
        const response = await searchCreatorInventoryItems(
          { query, filter, maxPageSize: PAGE_SIZE, pageToken },
          {},
          { signal },
        );
        for (const item of response.items ?? []) {
          const mappedItem = mapCreatorInventoryItem(item);
          // Archived assets are hidden from the picker, matching the Development Items active view.
          if (mappedItem != null && mappedItem.assetId > 0 && mappedItem.state !== 'Archived') {
            results.push({ assetId: mappedItem.assetId, name: mappedItem.name });
          }
        }
        pageToken = response.nextPageToken ?? undefined;
      } while (pageToken && results.length < MAX_ASSETS);

      return results;
    },
  });
};
