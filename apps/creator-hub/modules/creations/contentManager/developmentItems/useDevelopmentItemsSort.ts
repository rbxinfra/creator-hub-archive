import { useCallback, useMemo } from 'react';
import type { DevelopmentItemsListSorting } from './components/DevelopmentItemsList';
import type { DevelopmentItemsSortControlProps } from './components/DevelopmentItemsSortControl';
import {
  logDevelopmentItemsSort,
  type DevelopmentItemsBrowseContext,
} from './developmentItemsAnalytics';
import { DevelopmentItemsSort, isDevelopmentItemsSort } from './developmentItemsInventoryUtils';
import useDevelopmentItemsInventoryTranslations from './useDevelopmentItemsInventoryTranslations';

const SORT_BEST_MATCH = 'best_match';
const SORT_MENU_ORDER = [
  DevelopmentItemsSort.CreatedNewest,
  DevelopmentItemsSort.CreatedOldest,
  DevelopmentItemsSort.UpdatedNewest,
  DevelopmentItemsSort.UpdatedOldest,
] as const;

export type DevelopmentItemsSortMenu = Omit<
  DevelopmentItemsSortControlProps,
  'ariaLabel' | 'label'
>;

type UseDevelopmentItemsSortParams = {
  browseContext: DevelopmentItemsBrowseContext;
  isEnabled: boolean;
  isSearching: boolean;
  onSortChange: (sort: DevelopmentItemsSort) => void;
  sort: DevelopmentItemsSort;
};

/** Search results are ranked by relevance, so the sort menu locks to best match while searching. */
const useDevelopmentItemsSort = ({
  browseContext,
  isEnabled,
  isSearching,
  onSortChange,
  sort,
}: UseDevelopmentItemsSortParams) => {
  const {
    sortBestMatch,
    sortCreatedNewest,
    sortCreatedOldest,
    sortUpdatedNewest,
    sortUpdatedOldest,
  } = useDevelopmentItemsInventoryTranslations();
  const sortLabels = useMemo<Record<DevelopmentItemsSort, string>>(
    () => ({
      [DevelopmentItemsSort.CreatedNewest]: sortCreatedNewest,
      [DevelopmentItemsSort.CreatedOldest]: sortCreatedOldest,
      [DevelopmentItemsSort.UpdatedNewest]: sortUpdatedNewest,
      [DevelopmentItemsSort.UpdatedOldest]: sortUpdatedOldest,
    }),
    [sortCreatedNewest, sortCreatedOldest, sortUpdatedNewest, sortUpdatedOldest],
  );
  const sortOptions = useMemo(
    () => SORT_MENU_ORDER.map((value) => ({ label: sortLabels[value], value })),
    [sortLabels],
  );
  const searchSortOptions = useMemo(
    () => [{ label: sortBestMatch, value: SORT_BEST_MATCH }],
    [sortBestMatch],
  );
  const changeSort = useCallback(
    (value: DevelopmentItemsSort, control: 'column_header' | 'menu') => {
      if (value === sort) {
        return;
      }
      logDevelopmentItemsSort({ ...browseContext, action: 'change', control, to: value });
      onSortChange(value);
    },
    [browseContext, onSortChange, sort],
  );
  const handleMenuChange = useCallback(
    (value: string) => {
      if (isDevelopmentItemsSort(value)) {
        changeSort(value, 'menu');
      }
    },
    [changeSort],
  );
  const handleMenuOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        logDevelopmentItemsSort({ ...browseContext, action: 'open', control: 'menu' });
      }
    },
    [browseContext],
  );
  const sortMenu = useMemo<DevelopmentItemsSortMenu>(
    () => ({
      isDisabled: isSearching,
      onChange: handleMenuChange,
      onOpenChange: handleMenuOpenChange,
      options: isSearching ? searchSortOptions : sortOptions,
      value: isSearching ? SORT_BEST_MATCH : sort,
    }),
    [handleMenuChange, handleMenuOpenChange, isSearching, searchSortOptions, sort, sortOptions],
  );
  const listSorting = useMemo<DevelopmentItemsListSorting | undefined>(
    () =>
      isEnabled && !isSearching
        ? {
            getSortLabel: (value) => sortLabels[value],
            onSortChange: (value) => changeSort(value, 'column_header'),
            sort,
          }
        : undefined,
    [changeSort, isEnabled, isSearching, sort, sortLabels],
  );

  return { listSorting, sortMenu };
};

export default useDevelopmentItemsSort;
