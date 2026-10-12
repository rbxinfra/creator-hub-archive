import { queryOptions, useQuery, type UseQueryOptions } from '@tanstack/react-query';
import passesClient, { type GamePassConfigV2 } from '@modules/clients/passes';
import { DEFAULT_RETRIES, DEFAULT_STALE_TIME, gamePassKeys } from './constants';

type UseListAllPassesForUniverseParams = {
  universeId: number;
  pageSize?: number;
  isArchived?: boolean;
  isForSale?: boolean;
};

// Generalizing final data type for `select` transformations.
type Options<TData = GamePassConfigV2[]> = Omit<
  UseQueryOptions<GamePassConfigV2[], Error, TData>,
  'queryKey' | 'queryFn'
>;

const DEFAULT_PAGE_SIZE = 400;

async function listAllPassesForUniverse({
  universeId,
  pageSize = DEFAULT_PAGE_SIZE,
  isArchived,
  isForSale,
}: UseListAllPassesForUniverseParams): Promise<GamePassConfigV2[]> {
  const request = {
    universeId,
    pageSize,
    isArchived,
    isForSale,
  };

  // Errors will be propagated to the caller
  let response = await passesClient.listGamePassConfigsByUniverse(request);

  let passes = response.gamePasses;
  while (response.nextPageToken) {
    response = await passesClient.listGamePassConfigsByUniverse({
      ...request,
      pageToken: response.nextPageToken,
    });
    passes = passes.concat(response.gamePasses);
  }

  return passes;
}

export function listAllPassesForUniverseQueryOptions<TData = GamePassConfigV2[]>(
  params: UseListAllPassesForUniverseParams,
  options?: Options<TData>,
) {
  const { universeId, pageSize, isArchived, isForSale } = params;
  return queryOptions<GamePassConfigV2[], Error, TData>({
    queryKey: gamePassKeys.listAll(universeId, { pageSize, isArchived, isForSale }),
    queryFn: () => listAllPassesForUniverse({ universeId, pageSize, isArchived, isForSale }),
    staleTime: DEFAULT_STALE_TIME,
    retry: DEFAULT_RETRIES,
    ...options,
  });
}

/** General query hook for fetching all passes for a universe. */
export function useListAllPassesForUniverse<TData = GamePassConfigV2[]>(
  params: UseListAllPassesForUniverseParams,
  options: Options<TData> = {},
) {
  return useQuery(listAllPassesForUniverseQueryOptions(params, options));
}
