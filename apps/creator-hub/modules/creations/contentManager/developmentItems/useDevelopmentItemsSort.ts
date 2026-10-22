import { useCallback, useMemo } from 'react';
import type { DevelopmentItemsListSorting } from './components/DevelopmentItemsList';
import type { InventoryFilterDropdownProps } from './components/InventoryFilterDropdown';
import {
  logDevelopmentItemsSort,
  type DevelopmentItemsBrowseContext,
} from './developmentItemsAnalytics';
import {
  DevelopmentItemsSort,
  developmentItemsSortOptions,
  isDevelopmentItemsSort,
} from './developmentItemsInventoryUtils';
import useDevelopmentItemsInventoryTranslations from './useDevelopmentItemsInventoryTranslations';

const SORT_BEST_MATCH = 'best_match';

export type DevelopmentItemsSortMenu = Pick<
  InventoryFilterDropdownProps,
  'isDisabled' | 'onChange' | 'onOpenChange' | 'options' | 'value'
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
  const { sortBestMatch, sortDateAddedAsc, sortDateAddedDesc, sortUpdatedAsc, sortUpdatedDesc } =
    useDevelopmentItemsInventoryTranslations();
  const sortLabels = useMemo<Record<DevelopmentItemsSort, string>>(
    () => ({
      [DevelopmentItemsSort.CreatedNewest]: sortDateAddedDesc,
      [DevelopmentItemsSort.CreatedOldest]: sortDateAddedAsc,
      [DevelopmentItemsSort.UpdatedNewest]: sortUpdatedDesc,
      [DevelopmentItemsSort.UpdatedOldest]: sortUpdatedAsc,
    }),
    [sortDateAddedAsc, sortDateAddedDesc, sortUpdatedAsc, sortUpdatedDesc],
  );
  const sortOptions = useMemo(
    () =>
      developmentItemsSortOptions.map((option) => ({ label: sortLabels[option], value: option })),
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
