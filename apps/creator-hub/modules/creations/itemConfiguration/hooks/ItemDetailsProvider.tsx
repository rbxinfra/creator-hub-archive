import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import ItemDetailsContext from './ItemDetailsContext';
import { useCollectiblesMetadataQuery, useItemQuery } from './itemDetailsQueries';

const ItemDetailsProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const router = useRouter();
  const rawId = router.query.id;
  const id = typeof rawId === 'string' ? rawId : '';
  const isBundle = router.pathname.split('/').includes('bundle');
  const ready = router.isReady;

  const metadataQuery = useCollectiblesMetadataQuery(ready);
  const itemQuery = useItemQuery(isBundle, id, ready && id !== '');

  const { refetch: refetchMetadata } = metadataQuery;
  const { refetch: refetchItem } = itemQuery;
  const refreshItemDetails = useCallback(() => {
    void refetchMetadata();
    void refetchItem();
  }, [refetchMetadata, refetchItem]);

  const contextValue = useMemo(
    () => ({
      isLoadingItem: metadataQuery.isPending || itemQuery.isPending,
      isErrorLoadingItem: itemQuery.data === null,
      refreshItemDetails,
      collectiblesMetadata: metadataQuery.data,
      marketplaceItemDetails: itemQuery.data,
    }),
    [
      metadataQuery.isPending,
      itemQuery.isPending,
      refreshItemDetails,
      metadataQuery.data,
      itemQuery.data,
    ],
  );

  return <ItemDetailsContext.Provider value={contextValue}>{children}</ItemDetailsContext.Provider>;
};

export default ItemDetailsProvider;
