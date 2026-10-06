import type { Dispatch, FunctionComponent, SetStateAction } from 'react';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { SortOrder } from '@rbx/core';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import FiltersContext, { defaultAssetsSort } from '../contexts/CreationsFiltersContext';
import type { AssetSorts } from '../interfaces/CreationsFilters';

const defaultFilters = {
  sort: defaultAssetsSort,
  sortOrder: SortOrder.Desc,
  isArchived: false,
  isPublishOnly: false,
  isOnMarketplace: false,
};

const CreationsFiltersProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const { user: currentUser } = useAuthentication();

  const [rawSort, setSort] = useLocalStorage<AssetSorts>(
    `creationSort.${currentUser?.id}`,
    defaultFilters.sort,
  );

  const stableSortRef = useRef(rawSort);
  const sort = useMemo(() => {
    const prev = stableSortRef.current;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.keys returns string[]
    const keys = Object.keys(rawSort) as Array<keyof AssetSorts>;
    // oxlint-disable-next-line react/refs -- keeps the sort object referentially stable while localStorage returns a new object with the same values
    const changed = keys.some((k) => rawSort[k] !== prev[k]);
    if (changed) {
      // oxlint-disable-next-line react/refs -- keeps the sort object referentially stable while localStorage returns a new object with the same values
      stableSortRef.current = rawSort;
    }
    // oxlint-disable-next-line react/refs -- keeps the sort object referentially stable while localStorage returns a new object with the same values
    return stableSortRef.current;
  }, [rawSort]);
  const [sortOrder, setSortOrder] = useLocalStorage(
    `creationSortOrder.${currentUser?.id}`,
    defaultFilters.sortOrder,
  ) as [SortOrder, Dispatch<SetStateAction<SortOrder>>];
  const [isArchived, setIsArchived] = useState<boolean>(defaultFilters.isArchived);
  const [isAgeRestrictedCollaboration, setIsAgeRestrictedCollaboration] = useState<boolean>(false);
  const [isPublicOnly, setIsPublicOnly] = useState<boolean>(defaultFilters.isPublishOnly);
  const [isOnMarketplace, setIsOnMarketplace] = useState<boolean>(defaultFilters.isOnMarketplace);

  const resetAllFilters = useCallback(() => {
    setSort(defaultFilters.sort);
    setSortOrder(defaultFilters.sortOrder);
    setIsArchived(defaultFilters.isArchived);
    setIsAgeRestrictedCollaboration(false);
    setIsPublicOnly(defaultFilters.isPublishOnly);
    setIsOnMarketplace(defaultFilters.isOnMarketplace);
  }, [setSort, setSortOrder]);

  const contextValue = useMemo(
    () => ({
      isArchived,
      isAgeRestrictedCollaboration,
      isOnMarketplace,
      isPublicOnly,
      resetAllFilters,
      setIsArchived,
      setIsAgeRestrictedCollaboration,
      setIsOnMarketplace,
      setIsPublicOnly,
      setSort,
      setSortOrder,
      sort,
      sortOrder,
    }),
    [
      isArchived,
      isAgeRestrictedCollaboration,
      isOnMarketplace,
      isPublicOnly,
      resetAllFilters,
      setIsArchived,
      setIsAgeRestrictedCollaboration,
      setIsOnMarketplace,
      setIsPublicOnly,
      setSort,
      setSortOrder,
      sort,
      sortOrder,
    ],
  );

  return (
    // oxlint-disable-next-line react/refs -- keeps the sort object referentially stable while localStorage returns a new object with the same values
    <FiltersContext.Provider value={contextValue}>{children}</FiltersContext.Provider>
  );
};

export default CreationsFiltersProvider;
