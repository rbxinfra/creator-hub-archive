import type { QueryClient } from '@tanstack/react-query';
import type { ProductTransactionVolume } from '@rbx/client-price-experimentation-api/v1';
import priceExperimentationApi from '@modules/clients/priceExperimentation';
import type { ManagedProductReference } from '../types';
import {
  DEFAULT_STALE_TIME,
  managedPricingProductTransactionVolumeKeys,
  PRODUCT_TRANSACTION_VOLUME_BATCH_SIZE,
  PRODUCT_TRANSACTION_VOLUME_GC_TIME,
  PRODUCT_TRANSACTION_VOLUME_REQUEST_INTERVAL_MS,
} from './constants';

export type ProductTransactionVolumesByIdentity = Record<string, ProductTransactionVolume>;

// Share one start queue across every transaction-volume query using this client.
const requestStartQueueTails = new WeakMap<QueryClient, Promise<void>>();

export function getProductTransactionVolumeIdentity(product: {
  type: ProductTransactionVolume['productType'];
  id: number | string;
}): string {
  return `${product.type}:${product.id}`;
}

function waitForRequestInterval(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, PRODUCT_TRANSACTION_VOLUME_REQUEST_INTERVAL_MS);
  });
}

/** Spaces request starts while allowing responses to arrive concurrently. */
function runQueuedRequest<T>(
  queryClient: QueryClient,
  signal: AbortSignal,
  request: () => Promise<T>,
): Promise<T> {
  const previousStart = requestStartQueueTails.get(queryClient) ?? Promise.resolve();

  // Queue the spacing timer, not the response, so later requests can start while this one runs.
  return new Promise<T>((resolve, reject) => {
    const nextStart = previousStart.then(async () => {
      if (signal.aborted) {
        reject(new DOMException('The operation was aborted', 'AbortError'));
        return undefined;
      }

      void Promise.resolve().then(request).then(resolve, reject);
      await waitForRequestInterval();
      return undefined;
    });
    requestStartQueueTails.set(queryClient, nextStart);
  });
}

function getUniqueProducts(
  products: ReadonlyArray<ManagedProductReference>,
): ManagedProductReference[] {
  const uniqueProducts = new Map<string, ManagedProductReference>();
  for (const product of products) {
    const identity = getProductTransactionVolumeIdentity(product);
    if (!uniqueProducts.has(identity)) {
      uniqueProducts.set(identity, { id: product.id, type: product.type });
    }
  }
  return [...uniqueProducts.values()];
}

function chunkProducts(
  products: ReadonlyArray<ManagedProductReference>,
): ManagedProductReference[][] {
  const chunks: ManagedProductReference[][] = [];
  for (let start = 0; start < products.length; start += PRODUCT_TRANSACTION_VOLUME_BATCH_SIZE) {
    chunks.push(products.slice(start, start + PRODUCT_TRANSACTION_VOLUME_BATCH_SIZE));
  }
  return chunks;
}

function getFreshCachedVolume(
  queryClient: QueryClient,
  universeId: number,
  product: ManagedProductReference,
  now: number,
): ProductTransactionVolume | undefined {
  const state = queryClient.getQueryState<ProductTransactionVolume>(
    managedPricingProductTransactionVolumeKeys.product(universeId, product),
  );
  if (
    state?.data === undefined ||
    state.isInvalidated ||
    now - state.dataUpdatedAt >= DEFAULT_STALE_TIME
  ) {
    return undefined;
  }
  return state.data;
}

async function fetchAndCacheChunk({
  queryClient,
  universeId,
  products,
  signal,
}: {
  queryClient: QueryClient;
  universeId: number;
  products: ManagedProductReference[];
  signal: AbortSignal;
}): Promise<void> {
  const expectedProducts = new Map(
    products.map((product) => [getProductTransactionVolumeIdentity(product), product]),
  );
  const apiProducts = products.map(({ id, type }) => ({
    productIdentifier: id.toString(),
    productType: type,
  }));

  const { response, requestStartedAt } = await runQueuedRequest(queryClient, signal, async () => {
    const startedAt = Date.now();
    const apiResponse = await priceExperimentationApi.batchGetProductTransactionVolumes(
      { universeId, body: { products: apiProducts } },
      { signal },
    );
    return { response: apiResponse, requestStartedAt: startedAt };
  });

  if (signal.aborted) {
    throw new DOMException('The operation was aborted', 'AbortError');
  }

  // Match by product identity because the API does not guarantee response order.
  const responseByIdentity = new Map<string, ProductTransactionVolume>();
  for (const volume of response.productsTransactionVolumes) {
    const identity = getProductTransactionVolumeIdentity({
      type: volume.productType,
      id: volume.productIdentifier,
    });
    if (!expectedProducts.has(identity) || responseByIdentity.has(identity)) {
      throw new Error('The transaction volume response did not match the request');
    }
    responseByIdentity.set(identity, volume);
  }

  if (responseByIdentity.size !== expectedProducts.size) {
    throw new Error('The transaction volume response was incomplete');
  }

  // Cache each product's volume in the query client.
  for (const [identity, product] of expectedProducts) {
    const queryKey = managedPricingProductTransactionVolumeKeys.product(universeId, product);
    const currentState = queryClient.getQueryState<ProductTransactionVolume>(queryKey);
    if ((currentState?.dataUpdatedAt ?? 0) > requestStartedAt) {
      continue;
    }
    queryClient.setQueryData(queryKey, responseByIdentity.get(identity), {
      updatedAt: requestStartedAt,
    });
  }
}

export async function loadProductTransactionVolumes({
  queryClient,
  universeId,
  products,
  signal,
}: {
  queryClient: QueryClient;
  universeId: number;
  products: ReadonlyArray<ManagedProductReference>;
  signal: AbortSignal;
}): Promise<ProductTransactionVolumesByIdentity> {
  // Seeded product entries have no observers, so retain them long enough for other batches.
  queryClient.setQueryDefaults(managedPricingProductTransactionVolumeKeys.all(universeId), {
    staleTime: DEFAULT_STALE_TIME,
    gcTime: PRODUCT_TRANSACTION_VOLUME_GC_TIME,
  });

  const uniqueProducts = getUniqueProducts(products);
  const now = Date.now();
  const missingProducts = uniqueProducts.filter(
    (product) => getFreshCachedVolume(queryClient, universeId, product, now) === undefined,
  );
  // Let successful chunks seed the cache before retrying any failed chunk.
  const settledChunks = await Promise.allSettled(
    chunkProducts(missingProducts).map((chunk) =>
      fetchAndCacheChunk({ queryClient, universeId, products: chunk, signal }),
    ),
  );
  const failedChunk = settledChunks.find((result) => result.status === 'rejected');
  if (failedChunk) {
    throw failedChunk.reason;
  }

  const volumes: ProductTransactionVolumesByIdentity = {};
  for (const product of uniqueProducts) {
    const volume = queryClient.getQueryData<ProductTransactionVolume>(
      managedPricingProductTransactionVolumeKeys.product(universeId, product),
    );
    if (!volume) {
      throw new Error('The transaction volume response was incomplete');
    }
    volumes[getProductTransactionVolumeIdentity(product)] = volume;
  }
  return volumes;
}
