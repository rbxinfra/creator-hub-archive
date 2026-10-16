import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { searchCreatorInventoryItems } from '@modules/clients/creatorInventory';
import type {
  CreatorInventoryOrderBy,
  CreatorInventoryScope,
} from '@modules/clients/creatorInventory';
import {
  DEVELOPMENT_ITEMS_INVENTORY_QUERY_KEY,
  isNewestUpdatedFirstOrderBy,
  reconcileDevelopmentItemsInventoryMetadata,
  reconcileDevelopmentItemsInventoryUploads,
} from '../../common/utils/developmentItemsInventoryCache';
import {
  buildCreatorInventorySearchFilter,
  mapCreatorInventoryItem,
  type DevelopmentItemsAssetTypesSelection,
  type DevelopmentItemsSourceSelection,
} from './developmentItemsInventoryUtils';

const DEFAULT_PAGE_SIZE = 30;
const PAGE_SIZE_OPTIONS = [10, 25, 30, 50, 100, 250, 500] as const;
// Avoid redundant requests during quick inventory interactions.
const INVENTORY_STALE_TIME_MS = 30_000;

type DevelopmentItemsInventoryQuery = {
  assetTypes: DevelopmentItemsAssetTypesSelection;
  enabled?: boolean;
  /** Omitted means archive state is not filtered by the API. */
  isArchived?: boolean;
  orderBy?: CreatorInventoryOrderBy;
  pageSize: number;
  pageToken?: string;
  query: string;
  scope?: CreatorInventoryScope;
  source: DevelopmentItemsSourceSelection;
};

// New keys go after pageToken: the upload cache reads the earlier positions by index.
const developmentItemsInventoryQueryKey = ({
  assetTypes,
  isArchived,
  orderBy,
  pageSize,
  pageToken,
  query,
  scope,
  source,
}: DevelopmentItemsInventoryQuery) => [
  ...DEVELOPMENT_ITEMS_INVENTORY_QUERY_KEY,
  scope?.type,
  scope?.id,
  assetTypes,
  source,
  query,
  pageSize,
  pageToken,
  isArchived,
  orderBy,
];

const useDevelopmentItemsInventory = ({
  assetTypes,
  enabled = true,
  isArchived,
  orderBy,
  pageSize,
  pageToken,
  query,
  scope,
  source,
}: DevelopmentItemsInventoryQuery) => {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: developmentItemsInventoryQueryKey({
      assetTypes,
      isArchived,
      orderBy,
      pageSize,
      pageToken,
      query: query.trim(),
      scope,
      source,
    }),
    queryFn: async ({ signal }) => {
      if (scope == null) {
        throw new Error('A creator scope is required to load inventory.');
      }

      const response = await searchCreatorInventoryItems(
        {
          query: query.trim(),
          filter: buildCreatorInventorySearchFilter(scope, assetTypes, source),
          maxPageSize: pageSize,
          pageToken,
        },
        { isArchived, orderBy },
        { signal },
      );

      const responseItems = response.items ?? [];
      const serverMetadataByAssetId = new Map<
        number,
        { description?: string | null; name?: string }
      >();
      const items = responseItems.flatMap((item) => {
        const mappedItem = mapCreatorInventoryItem(item);
        if (mappedItem != null) {
          serverMetadataByAssetId.set(mappedItem.assetId, {
            description: item.assetItem?.asset?.description,
            name: item.assetItem?.asset?.displayName,
          });
        }
        return mappedItem == null ? [] : [mappedItem];
      });

      const reconciledItems = reconcileDevelopmentItemsInventoryMetadata(
        queryClient,
        items,
        serverMetadataByAssetId,
        { keepServerOrder: !isNewestUpdatedFirstOrderBy(orderBy) },
      );

      // Fresh uploads are active and newest, so they only belong at the top of newest-first results.
      const showsFreshUploads =
        isArchived !== true && (orderBy == null || orderBy.endsWith(' desc'));
      return {
        items: showsFreshUploads
          ? reconcileDevelopmentItemsInventoryUploads(queryClient, reconciledItems, {
              assetTypes,
              pageToken,
              query,
              scope,
              source,
            })
          : reconciledItems,
        nextPageToken: response.nextPageToken,
      };
    },
    enabled: enabled && scope != null,
    placeholderData: keepPreviousData,
    staleTime: INVENTORY_STALE_TIME_MS,
  });
};

export { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS };
export default useDevelopmentItemsInventory;
