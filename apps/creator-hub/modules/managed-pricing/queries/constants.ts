import type { ManagedProductReference } from '../types';

/** The initial number of products to prefetch on first load. */
export const INITIAL_FETCH_TOTAL = 3000 as number;

/** The default page size for the developer product list query */
export const DEFAULT_PAGE_SIZE = 400 as number;

export const DEFAULT_RETRIES = 3 as number;

/** Default stale time for managed pricing queries. */
export const DEFAULT_STALE_TIME = 60 * 60 * 1000;

export const PRODUCT_TRANSACTION_VOLUME_BATCH_SIZE = 400;
const PRODUCT_TRANSACTION_VOLUME_REQUESTS_PER_SECOND = 6;
export const PRODUCT_TRANSACTION_VOLUME_REQUEST_INTERVAL_MS = Math.ceil(
  1000 / PRODUCT_TRANSACTION_VOLUME_REQUESTS_PER_SECOND,
);
export const PRODUCT_TRANSACTION_VOLUME_GC_TIME = 2 * DEFAULT_STALE_TIME;

function normalizeManagedProductReferences(
  products: ReadonlyArray<ManagedProductReference>,
): ManagedProductReference[] {
  const uniqueProducts = new Map(
    products.map(({ id, type }) => [`${type}:${id}`, { id, type }] as const),
  );

  return [...uniqueProducts.values()].sort((first, second) => {
    if (first.type === second.type) {
      return first.id - second.id;
    }
    return first.type < second.type ? -1 : 1;
  });
}

/** Base query keys for managed pricing */
export const managedPricingKeys = {
  base: (universeId: number | undefined) => ['managed-pricing', universeId] as const,
  giftingTradingStatus: (universeId: number) =>
    [...managedPricingKeys.base(universeId), 'gifting-trading-status'] as const,
  managedPricingStatus: (universeId: number | undefined) =>
    [...managedPricingKeys.base(universeId), 'status'] as const,
  managedPricingSummary: (universeId: number, params?: { mock?: boolean }) =>
    [...managedPricingKeys.base(universeId), 'summary', params] as const,
  managedPricingMetadata: (universeId: number) =>
    [...managedPricingKeys.base(universeId), 'metadata'] as const,
} as const;

/** Query keys for managed pricing product transaction volumes */
export const managedPricingProductTransactionVolumeKeys = {
  all: (universeId: number) =>
    [...managedPricingKeys.base(universeId), 'product-transaction-volumes'] as const,
  product: (universeId: number, product: ManagedProductReference) =>
    [
      ...managedPricingProductTransactionVolumeKeys.all(universeId),
      'product',
      product.type,
      product.id,
    ] as const,
  batch: (universeId: number, products: ReadonlyArray<ManagedProductReference>) =>
    [
      ...managedPricingProductTransactionVolumeKeys.all(universeId),
      'batch',
      normalizeManagedProductReferences(products),
    ] as const,
} as const;

/** Query keys for managed pricing events */
export const managedPricingEventKeys = {
  all: (universeId: number | undefined) =>
    [...managedPricingKeys.base(universeId), 'events'] as const,
  listAll: (universeId: number, params?: { pageSize?: number; mock?: boolean }) =>
    [...managedPricingEventKeys.all(universeId), 'listAll', params] as const,
  event: (
    universeId: number | undefined,
    eventId: string | undefined,
    params?: { mock?: boolean },
  ) => [...managedPricingEventKeys.all(universeId), 'event', eventId, params] as const,
} as const;

/** Query keys for managed pricing experiments */
export const managedPricingExperimentKeys = {
  experiment: (universeId: number | undefined, experimentId: string | undefined) =>
    [...managedPricingKeys.base(universeId), 'experiments', experimentId] as const,
  summary: (
    universeId: number | undefined,
    experimentId: string | undefined,
    params?: { mock?: boolean },
  ) =>
    [
      ...managedPricingExperimentKeys.experiment(universeId, experimentId),
      'summary',
      params,
    ] as const,
  productDetails: (
    universeId: number,
    experimentId: string,
    params?: { pageSize?: number; mock?: boolean },
  ) =>
    [
      ...managedPricingExperimentKeys.experiment(universeId, experimentId),
      'products',
      params,
    ] as const,
} as const;
