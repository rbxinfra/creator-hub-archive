import { useMemo } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  useOptionalCustomDashboardService,
  useOptionalCustomDashboardsBackendState,
} from '../service/CustomDashboardServiceProvider';
import type { CustomDashboardListItem, CustomDashboardListResult } from '../types';
import { LIST_STALE_TIME_MS, customDashboardQueryKeys } from './customDashboardsQueryConfig';

/** Server page size for the add-to-dashboard picker's cursor pagination. */
export const DASHBOARD_PICKER_PAGE_SIZE = 25;

type UseDashboardsInfiniteListQueryOptions = {
  readonly enabled?: boolean;
  readonly allowMissingProvider?: boolean;
  readonly pageSize?: number;
};

export type DashboardsInfiniteListResult = {
  /** Local-only copies (hybrid mode), always first; carried on the first page. */
  readonly localItems: ReadonlyArray<CustomDashboardListItem>;
  /** Server dashboards accumulated across every fetched page. */
  readonly serverItems: ReadonlyArray<CustomDashboardListItem>;
  /** True while the first page is loading. */
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly fetchNextPage: () => void;
};

/**
 * Cursor-paginated dashboard list for the add-to-dashboard picker. Unlike
 * `useDashboardsListQuery`, which sweeps every page on mount via the
 * `listAllDashboards` branch, this fetches one page at a time and only when
 * `enabled` (the picker passes the dialog's open state), so opening Explore
 * Mode no longer triggers `ListDashboards`.
 *
 * Like `useDashboardsListQuery`, each page writes its embedded capabilities
 * through to the shared capabilities cache entry, so opening the picker also
 * refreshes what it may do.
 */
export function useDashboardsInfiniteListQuery(
  universeId: number,
  options?: UseDashboardsInfiniteListQueryOptions,
): DashboardsInfiniteListResult {
  const queryClient = useQueryClient();
  const service = useOptionalCustomDashboardService();
  const { isReady: isBackendReady } = useOptionalCustomDashboardsBackendState();
  const pageSize = options?.pageSize ?? DASHBOARD_PICKER_PAGE_SIZE;

  const query = useInfiniteQuery<CustomDashboardListResult>({
    queryKey: customDashboardQueryKeys.listInfinite(universeId, pageSize),
    queryFn: async ({ pageParam }) => {
      if (!service) {
        throw new Error('Custom dashboard service is unavailable.');
      }
      const page = await service.list(universeId, {
        pageSize,
        pageToken: typeof pageParam === 'string' ? pageParam : undefined,
      });
      if (page.capabilities) {
        queryClient.setQueryData(
          customDashboardQueryKeys.capabilities(universeId),
          page.capabilities,
        );
      }
      return page;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
    staleTime: LIST_STALE_TIME_MS,
    enabled:
      isBackendReady &&
      service !== null &&
      (options?.enabled ?? true) &&
      Number.isFinite(universeId) &&
      universeId > 0,
  });

  if (!service && options?.allowMissingProvider !== true) {
    throw new Error(
      'useDashboardsInfiniteListQuery() must be used within a CustomDashboardServiceProvider.',
    );
  }

  const { fetchNextPage } = query;

  return useMemo(() => {
    const pages = query.data?.pages ?? [];
    const firstPage = pages[0];
    return {
      // `localItems` is recomputed by the hybrid service on every page, so take
      // it only from the first page to avoid duplicating browser-local copies.
      localItems: firstPage?.localItems ?? [],
      serverItems: pages.flatMap((page) => page.items),
      isLoading: query.isLoading,
      isError: query.isError,
      hasNextPage: query.hasNextPage,
      isFetchingNextPage: query.isFetchingNextPage,
      fetchNextPage: () => {
        void fetchNextPage();
      },
    };
  }, [
    fetchNextPage,
    query.data,
    query.hasNextPage,
    query.isError,
    query.isFetchingNextPage,
    query.isLoading,
  ]);
}
