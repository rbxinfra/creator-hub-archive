import type { QueryClient } from '@tanstack/react-query';
import { AvatarItemTargetType } from '@modules/clients/analytics';
import type { CategoryNode } from '@modules/clients/itemconfiguration';
import itemConfigurationClient, {
  CategoryDomain,
  ItemTargetType,
} from '@modules/clients/itemconfiguration';
import { getTaxonomyCategoriesQueryKey } from '@modules/creations/avatarItem/hooks/useTaxonomyCategories';
import type { ParsedAvatarItemKey } from './avatarItemKey';
import { keyToString } from './avatarItemKey';
import type { ItemCategoryNamesMap } from './buildAvatarItemPageConfig';

// Matches the default max batch size of item-configuration-api's POST v1/items/categories/batch.
export const ItemCategoriesBatchSize = 100;

const TaxonomyTreeStaleTime = 5 * 60_000;

const ItemCategoryNamesStaleTime = 60_000;

export const getItemCategoryNamesQueryKey = (assetIds: number[], bundleIds: number[]) =>
  ['itemConfiguration', 'batchGetItemCategories', assetIds, bundleIds] as const;

const getCategoryNamesById = (
  nodes: CategoryNode[] | undefined,
  namesById: Map<string, string> = new Map(),
): Map<string, string> => {
  nodes?.forEach((node) => {
    if (node.id && node.name) {
      namesById.set(node.id, node.name);
    }
    getCategoryNamesById(node.children, namesById);
  });
  return namesById;
};

const getItemCategoryNames = async (
  queryClient: QueryClient,
  assetIds: number[],
  bundleIds: number[],
): Promise<ItemCategoryNamesMap> => {
  const items = [
    ...assetIds.map((itemId) => ({ isBundle: false, itemId })),
    ...bundleIds.map((itemId) => ({ isBundle: true, itemId })),
  ];
  const batches: (typeof items)[] = [];
  for (let i = 0; i < items.length; i += ItemCategoriesBatchSize) {
    batches.push(items.slice(i, i + ItemCategoriesBatchSize));
  }

  // The batch endpoint only returns category ids; names come from the same tree the creations
  // category dropdown uses, so the display string is localized the same way.
  const [taxonomyTree, batchResponses] = await Promise.all([
    queryClient.fetchQuery({
      queryKey: getTaxonomyCategoriesQueryKey(CategoryDomain.NUMBER_3),
      queryFn: () => itemConfigurationClient.getItemCategories(CategoryDomain.NUMBER_3),
      staleTime: TaxonomyTreeStaleTime,
    }),
    Promise.all(batches.map((batch) => itemConfigurationClient.batchGetItemCategories(batch))),
  ]);

  const categoryNamesById = getCategoryNamesById(taxonomyTree.categories);
  const itemCategoryNames: ItemCategoryNamesMap = new Map();
  batchResponses.forEach(({ itemCategories }) => {
    itemCategories?.forEach(({ target, category }) => {
      const categoryName = category?.id ? categoryNamesById.get(category.id) : undefined;
      if (!target?.targetId || !categoryName) {
        return;
      }
      const itemKey: ParsedAvatarItemKey = {
        itemId: Number(target.targetId),
        targetType:
          target.targetType === ItemTargetType.NUMBER_1
            ? AvatarItemTargetType.Bundle
            : AvatarItemTargetType.AssetItem,
      };
      itemCategoryNames.set(keyToString(itemKey), categoryName);
    });
  });
  return itemCategoryNames;
};

/** Canonical taxonomy category names for the given items, keyed by avatar item key string. */
export const fetchCachedItemCategoryNames = (
  queryClient: QueryClient,
  assetIds: number[],
  bundleIds: number[],
): Promise<ItemCategoryNamesMap> => {
  const normalizedAssetIds = Array.from(new Set(assetIds)).sort((a, b) => a - b);
  const normalizedBundleIds = Array.from(new Set(bundleIds)).sort((a, b) => a - b);
  return queryClient.fetchQuery({
    queryKey: getItemCategoryNamesQueryKey(normalizedAssetIds, normalizedBundleIds),
    queryFn: () => getItemCategoryNames(queryClient, normalizedAssetIds, normalizedBundleIds),
    staleTime: ItemCategoryNamesStaleTime,
  });
};
