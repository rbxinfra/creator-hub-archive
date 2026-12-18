import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import { searchCreatorInventoryItems } from '@modules/clients/creatorInventory';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import {
  buildIpFamilyInventorySearchFilter,
  mapCreatorInventoryItem,
  type DevelopmentItemsInventoryItem,
} from '../../developmentItems/developmentItemsInventoryUtils';
import { LIST_IP_FAMILY_INVENTORY } from '../queryKeys';

type UseIpFamilyInventoryParams = {
  ipFamilyId: string;
  pageSize: number;
  pageToken: string | undefined;
  query: string;
  assetTypes: readonly CreatorInventoryAssetType[];
  enabled: boolean;
};

// Search returns 404 when the IP family exists but has no inventory yet.
const isNoIpFamilyInventoryError = (error: unknown) => getResponseFromError(error)?.status === 404;

const useIpFamilyInventory = ({
  ipFamilyId,
  pageSize,
  pageToken,
  query,
  assetTypes,
  enabled,
}: UseIpFamilyInventoryParams) =>
  useQuery({
    queryKey: LIST_IP_FAMILY_INVENTORY(ipFamilyId, pageSize, pageToken, query, assetTypes),
    queryFn: async ({ signal }) => {
      try {
        const response = await searchCreatorInventoryItems(
          {
            query: query.trim(),
            filter: buildIpFamilyInventorySearchFilter(ipFamilyId, assetTypes),
            maxPageSize: pageSize,
            pageToken,
          },
          { signal },
        );

        // Folders do not map to an inventory item, so they are dropped from the page.
        const items = (response.items ?? [])
          .map((item) => mapCreatorInventoryItem(item))
          .filter((item): item is DevelopmentItemsInventoryItem => item !== undefined);

        return {
          items,
          nextPageToken: response.nextPageToken,
        };
      } catch (error) {
        if (isNoIpFamilyInventoryError(error)) {
          return { items: [], nextPageToken: undefined };
        }
        throw error;
      }
    },
    enabled,
    placeholderData: keepPreviousData,
  });

export default useIpFamilyInventory;
