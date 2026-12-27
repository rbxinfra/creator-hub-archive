import { useMemo, useState } from 'react';
import { getShopItemListingStatus, type ShopItem, type ShopItemsFilters } from '../../types';

type UseShopItemsFiltersParams = {
  items: ShopItem[];
};

export function useShopItemsFilters({ items }: UseShopItemsFiltersParams) {
  const [filters, setFilters] = useState<ShopItemsFilters>({});

  const hasActiveFilter = useMemo(() => {
    const { listingStatus, type, categories } = filters;
    return listingStatus !== undefined || type !== undefined || (categories?.length ?? 0) > 0;
  }, [filters]);

  const filteredItems = useMemo<ShopItem[]>(() => {
    if (!hasActiveFilter) {
      return items;
    }

    const { listingStatus, type, categories } = filters;
    const hasCategoriesFilter = categories !== undefined && categories.length > 0;
    return items.filter((item) => {
      if (listingStatus !== undefined && getShopItemListingStatus(item) !== listingStatus) {
        return false;
      }
      if (type !== undefined && item.type !== type) {
        return false;
      }
      if (hasCategoriesFilter && !categories.includes(item.category.name)) {
        return false;
      }
      return true;
    });
  }, [items, filters, hasActiveFilter]);

  return {
    filters,
    setFilters,
    filteredItems,
    hasActiveFilter,
  } as const;
}
