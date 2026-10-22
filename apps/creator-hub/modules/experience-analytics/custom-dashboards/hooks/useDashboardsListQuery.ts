'use memo';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useOptionalCustomDashboardService,
  useOptionalCustomDashboardsBackendState,
} from '../service/CustomDashboardServiceProvider';
import type { CustomDashboardListOptions, CustomDashboardListResult } from '../types';
import { LIST_STALE_TIME_MS, customDashboardQueryKeys } from './customDashboardsQueryConfig';

type UseDashboardsListQueryOptions = CustomDashboardListOptions & {
  readonly enabled?: boolean;
  readonly allowMissingProvider?: boolean;
};

/**
 * Reads dashboards for the given universe via the `CustomDashboardService`
 * seam. Pass `pageSize` / `pageToken` for API-backed paging. The query key
 * matches the one fanned out by `useServiceSubscription`.
 *
 * The list response also carries the universe's server-authoritative
 * capabilities, which this writes through to the shared capabilities cache
 * entry. That is what lets the manage page, wrapped in
 * `CustomDashboardCapabilitiesFromList`, skip a separate capabilities request.
 */
export function useDashboardsListQuery(
  universeId: number,
  options?: UseDashboardsListQueryOptions,
) {
  const queryClient = useQueryClient();
  const service = useOptionalCustomDashboardService();
  const { isReady: isBackendReady } = useOptionalCustomDashboardsBackendState();
  const listOptions: CustomDashboardListOptions | undefined =
    options?.pageSize !== undefined || options?.pageToken !== undefined
      ? { pageSize: options.pageSize, pageToken: options.pageToken }
      : undefined;

  const query = useQuery<CustomDashboardListResult>({
    queryKey: customDashboardQueryKeys.list(universeId, listOptions),
    queryFn: async () => {
      if (!service) {
        throw new Error('Custom dashboard service is unavailable.');
      }
      const result = await service.list(universeId, listOptions);
      if (result.capabilities) {
        queryClient.setQueryData(
          customDashboardQueryKeys.capabilities(universeId),
          result.capabilities,
        );
      }
      return result;
    },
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
      'useDashboardsListQuery() must be used within a CustomDashboardServiceProvider.',
    );
  }
  return query;
}
