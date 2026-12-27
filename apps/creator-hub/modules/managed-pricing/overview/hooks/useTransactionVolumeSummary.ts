import { useMemo } from 'react';
import { useLoadInitialManagedProducts } from '../../manage-items/hooks/useLoadInitialManagedProducts';
import { useManagedProducts } from '../../manage-items/hooks/useManagedProducts';
import { DEFAULT_PAGE_SIZE, INITIAL_FETCH_TOTAL } from '../../queries/constants';
import type { ProductTransactionVolumesByIdentity } from '../../queries/loadProductTransactionVolumes';
import { useBatchGetProductTransactionVolumes } from '../../queries/useBatchGetProductTransactionVolumes';

function sumTotalTransactionVolumeLast30Days(volumes: ProductTransactionVolumesByIdentity) {
  return Object.values(volumes).reduce(
    (total, volume) => total + volume.transactionVolumeLast30Days,
    0,
  );
}

type UseTransactionVolumeSummaryOptions = {
  enabled?: boolean;
};

/**
 * Totals 30-day transaction volume of enabled products for the initial load of eligible managed products (3K).
 * Returns undefined when:
 * - The initial load is incomplete.
 * - The product limit is exceeded.
 * - The query is disabled.
 * - The transaction volumes have not resolved.
 *
 * Returns 0 after loading when there are no enabled products.
 */
export function useTransactionVolumeSummary(
  universeId: number,
  { enabled = true }: UseTransactionVolumeSummaryOptions = {},
) {
  const initialLoad = useLoadInitialManagedProducts({
    universeId,
    initialTotal: INITIAL_FETCH_TOTAL,
    pageSize: DEFAULT_PAGE_SIZE,
    enabled,
  });

  const { allProducts, totalCount, hasNextDevProductsPage } = useManagedProducts({
    universeId,
    pageSize: DEFAULT_PAGE_SIZE,
    enabled,
    disableBackgroundLoader: true,
  });

  const isOverProductLimit =
    enabled && (totalCount > INITIAL_FETCH_TOTAL || hasNextDevProductsPage);
  const products = useMemo(
    () =>
      enabled && !isOverProductLimit
        ? allProducts.filter((product) => product.isManagedPricingEnabled)
        : [],
    [allProducts, enabled, isOverProductLimit],
  );
  const volumeQuery = useBatchGetProductTransactionVolumes(
    { universeId, products },
    {
      enabled:
        enabled &&
        !initialLoad.isLoading &&
        !initialLoad.isError &&
        !isOverProductLimit &&
        products.length > 0,
      select: sumTotalTransactionVolumeLast30Days,
    },
  );

  // Only return the total if the initial load is complete and there are products to query.
  const totalEnabledTransactionVolumeLast30Days = useMemo(() => {
    // 1. If the query is disabled, the products are over the limit, the initial load is loading, or the initial load has an error, return undefined.
    if (!enabled || isOverProductLimit || initialLoad.isLoading || initialLoad.isError) {
      return undefined;
    }

    // 2. If there are no products enabled, return 0.
    if (products.length === 0) {
      return 0;
    }

    // 3. Return the total transaction volume for the enabled products.
    return volumeQuery.data;
  }, [
    enabled,
    isOverProductLimit,
    initialLoad.isLoading,
    initialLoad.isError,
    products,
    volumeQuery.data,
  ]);

  return {
    totalEnabledTransactionVolumeLast30Days,
    sampledProductCount: products.length,
    isOverProductLimit,
    isLoading: initialLoad.isLoading || volumeQuery.isLoading,
    isError: initialLoad.isError || volumeQuery.isError,
  } as const;
}
