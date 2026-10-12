import { useCallback, useMemo } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useQueries } from '@tanstack/react-query';
import useDebouncedValue from './useDebouncedValue';
import type { TMarketplaceItem } from './useMarketplaceItemSearch';
import { SEARCH_DEBOUNCE_MS } from './useMarketplaceItemSearch';
import {
  getLookedUpAssetType,
  getMarketplaceItemLookupQuery,
} from './useMarketplaceShareLinkTargetCheck';

type TLookupQueryFn = NonNullable<ReturnType<typeof getMarketplaceItemLookupQuery>['queryFn']>;

const TARGET_TYPES: TMarketplaceItem['targetType'][] = ['asset', 'bundle'];

export default function useMarketplaceItemIdLookup(id: string | undefined) {
  const debouncedId = useDebouncedValue(id, SEARCH_DEBOUNCE_MS);
  const targets: TMarketplaceItem[] = useMemo(
    () =>
      debouncedId ? TARGET_TYPES.map((targetType) => ({ targetType, targetId: debouncedId })) : [],
    [debouncedId],
  );

  const combine = useCallback(
    (results: UseQueryResult<Awaited<ReturnType<TLookupQueryFn>>>[]) => ({
      items: targets.flatMap((target, index): TMarketplaceItem[] => {
        const data = results[index]?.data;
        return data && 'item' in data
          ? [
              {
                ...target,
                name: data.item.name,
                assetType: getLookedUpAssetType(target, data.item),
              },
            ]
          : [];
      }),
      isPending: results.some((result) => result.isPending),
      isError: results.length > 0 && results.every((result) => result.isError),
    }),
    [targets],
  );

  const { items, isPending, isError } = useQueries({
    queries: targets.map(getMarketplaceItemLookupQuery),
    combine,
  });

  return {
    items,
    isLoading: debouncedId !== id || isPending,
    isError,
  };
}
