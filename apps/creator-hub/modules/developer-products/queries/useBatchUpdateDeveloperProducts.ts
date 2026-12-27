import { useMutation, type QueryClient, type UseMutationOptions } from '@tanstack/react-query';
import {
  ErrorCode,
  type BatchGetDeveloperProductConfigsResponse,
  type BulkUpdateDeveloperProductsResponse,
  type DeveloperProductChangedProperties,
  type DeveloperProductConfigV2,
  type DeveloperProductUpdate,
  type DeveloperProductUpdateError,
} from '@rbx/client-developer-products-api/v1';
import developerProductsClient from '@modules/clients/developerProducts';
import { executeBatchedUpdates } from '@modules/monetization-shared/batch-updates';
import {
  developerProductKeys,
  matchesDeveloperProductBatchConfigsQuery,
  matchesDeveloperProductListQuery,
} from './constants';
import type {
  InfiniteListDeveloperProductsData,
  ListDeveloperProductsConfigsResponse,
} from './useInfiniteListDeveloperProducts';

/** Request field names match the config field names, so one key covers both. */
export type DeveloperProductProperty = keyof DeveloperProductChangedProperties &
  keyof DeveloperProductConfigV2;

type MutationVariables = {
  productIds: number[];
  enabled: boolean;
  property: DeveloperProductProperty;
};

type Options = Omit<
  UseMutationOptions<BulkUpdateDeveloperProductsResponse, Error, MutationVariables>,
  'mutationFn'
> & {
  onPartialFailure?: (
    errors: BulkUpdateDeveloperProductsResponse['errors'],
    variables: MutationVariables,
  ) => void;
};

const DEFAULT_BATCH_LIMIT = 30;

async function bulkUpdateDeveloperProducts({
  universeId,
  productIds,
  enabled,
  property,
}: {
  universeId: number;
  productIds: number[];
  enabled: boolean;
  property: DeveloperProductProperty;
}): Promise<BulkUpdateDeveloperProductsResponse> {
  const updates = productIds.map((productId) => ({
    productId,
    changedProperties: {
      [property]: enabled,
    },
  })) satisfies DeveloperProductUpdate[];

  return executeBatchedUpdates(
    updates,
    {
      executeBatch: (chunk) =>
        developerProductsClient.batchUpdateDeveloperProducts({
          universeId,
          body: { developerProductUpdates: chunk },
        }),
      getPartialErrors: (response) => response.errors ?? [],
      createBatchFailureError: (update, reason): DeveloperProductUpdateError => ({
        productId: update.productId,
        error: {
          errorCode: ErrorCode.UnknownError,
          errorMessage: reason instanceof Error ? reason.message : 'Unknown error',
        },
      }),
    },
    { batchLimit: DEFAULT_BATCH_LIMIT },
  );
}

function setDeveloperProductProperty(
  product: Readonly<DeveloperProductConfigV2>,
  property: DeveloperProductProperty,
  enabled: boolean,
): Readonly<DeveloperProductConfigV2> {
  if ((product[property] ?? false) === enabled) {
    return product;
  }
  return { ...product, [property]: enabled };
}

export function updateDeveloperProductsPropertyQueryData(params: {
  oldData: InfiniteListDeveloperProductsData | undefined;
  updatedProductIds: Set<number>;
  property: DeveloperProductProperty;
  enabled: boolean;
}): InfiniteListDeveloperProductsData | undefined {
  const { oldData, updatedProductIds, property, enabled } = params;
  if (!oldData) {
    return undefined;
  }
  if (updatedProductIds.size === 0) {
    return oldData;
  }

  let hasUpdates = false;
  const updatedPages = oldData.pages.map((page) => {
    const updatedOverview = page.developerProducts?.map((product) => {
      if (!updatedProductIds.has(product.productId)) {
        return product;
      }
      const updated = setDeveloperProductProperty(product, property, enabled);
      if (updated !== product) {
        hasUpdates = true;
      }
      return updated;
    });

    return {
      developerProducts: updatedOverview,
      nextPageToken: page.nextPageToken,
    } satisfies ListDeveloperProductsConfigsResponse;
  });

  if (!hasUpdates) {
    return oldData;
  }

  return {
    pages: updatedPages,
    pageParams: oldData.pageParams,
  };
}

export function updateBatchGetDeveloperProductsPropertyQueryData(params: {
  oldData: BatchGetDeveloperProductConfigsResponse | undefined;
  updatedProductIds: Set<number>;
  property: DeveloperProductProperty;
  enabled: boolean;
}): BatchGetDeveloperProductConfigsResponse | undefined {
  const { oldData, updatedProductIds, property, enabled } = params;
  if (!oldData?.developerProducts) {
    return oldData;
  }
  if (updatedProductIds.size === 0) {
    return oldData;
  }

  let hasUpdates = false;
  const updatedProducts = oldData.developerProducts.map((product) => {
    if (!updatedProductIds.has(product.productId)) {
      return product;
    }
    const updated = setDeveloperProductProperty(product, property, enabled);
    if (updated !== product) {
      hasUpdates = true;
    }
    return updated;
  });

  return hasUpdates ? { ...oldData, developerProducts: updatedProducts } : oldData;
}

export function updateDeveloperProductConfigPropertyQueryData(params: {
  oldData: DeveloperProductConfigV2 | undefined;
  property: DeveloperProductProperty;
  enabled: boolean;
}): DeveloperProductConfigV2 | undefined {
  const { oldData, property, enabled } = params;
  if (!oldData) {
    return undefined;
  }
  return setDeveloperProductProperty(oldData, property, enabled);
}

/**
 * High-level cache writer: updates all developer product cache layers
 * (list, batch-get, individual config) for the given product IDs.
 */
export function setDeveloperProductPropertyCaches(params: {
  queryClient: QueryClient;
  universeId: number;
  updatedProductIds: Set<number>;
  property: DeveloperProductProperty;
  enabled: boolean;
}): void {
  const { queryClient, universeId, updatedProductIds, property, enabled } = params;

  queryClient.setQueriesData<InfiniteListDeveloperProductsData>(
    { predicate: (query) => matchesDeveloperProductListQuery(query, universeId) },
    (oldData) =>
      updateDeveloperProductsPropertyQueryData({
        oldData,
        updatedProductIds,
        property,
        enabled,
      }),
  );

  queryClient.setQueriesData<BatchGetDeveloperProductConfigsResponse>(
    { predicate: (query) => matchesDeveloperProductBatchConfigsQuery(query, universeId) },
    (oldData) =>
      updateBatchGetDeveloperProductsPropertyQueryData({
        oldData,
        updatedProductIds,
        property,
        enabled,
      }),
  );

  updatedProductIds.forEach((productId) => {
    queryClient.setQueryData<DeveloperProductConfigV2>(
      developerProductKeys.config(universeId, productId),
      (oldData) =>
        updateDeveloperProductConfigPropertyQueryData({
          oldData,
          property,
          enabled,
        }),
    );
  });
}

/**
 * Batch-updates a single boolean property (managed pricing or archived) for developer products.
 */
export function useBatchUpdateDeveloperProducts(
  { universeId }: { universeId: number },
  { onSuccess, onPartialFailure, ...options }: Options = {},
) {
  return useMutation({
    mutationKey: developerProductKeys.batchUpdate(universeId),
    mutationFn: ({ productIds, enabled, property }): Promise<BulkUpdateDeveloperProductsResponse> =>
      bulkUpdateDeveloperProducts({ universeId, productIds, enabled, property }),
    onSuccess: (response, variables, onSuccessResult, context) => {
      const updatedProductIds = new Set(variables.productIds);

      const isPartialFailure = !!response.errors?.length;
      if (isPartialFailure) {
        onPartialFailure?.(response.errors, variables);
        response.errors.forEach((error) => updatedProductIds.delete(error.productId));
      }

      setDeveloperProductPropertyCaches({
        queryClient: context.client,
        universeId,
        updatedProductIds,
        property: variables.property,
        enabled: variables.enabled,
      });

      // List queries are filtered by isArchived, so archived products need to move between lists.
      if (variables.property === 'isArchived' && updatedProductIds.size > 0) {
        void context.client.invalidateQueries({
          predicate: (query) => matchesDeveloperProductListQuery(query, universeId),
        });
      }

      onSuccess?.(response, variables, onSuccessResult, context);
    },
    ...options,
  });
}
