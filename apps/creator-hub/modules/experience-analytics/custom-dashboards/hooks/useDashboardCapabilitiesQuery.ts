import { useQuery } from '@tanstack/react-query';
import {
  type DashboardCapabilities,
  DENIED_DASHBOARD_CAPABILITIES,
} from '../capabilities/dashboardCapabilities';
import type { CustomDashboardService } from '../service/CustomDashboardService';
import {
  CAPABILITIES_STALE_TIME_MS,
  customDashboardQueryKeys,
} from './customDashboardsQueryConfig';

export type UseDashboardCapabilitiesQueryOptions = {
  /**
   * Whether this observer may fetch. A disabled observer still reads the
   * shared entry, so a list write-through reaches it.
   */
  readonly enabled: boolean;
};

export type DashboardCapabilitiesState = {
  /** Denied until the server answers. */
  readonly capabilities: DashboardCapabilities;
  /** True once a payload has been observed, from a fetch or a list write-through. */
  readonly isResolved: boolean;
  readonly isError: boolean;
};

/** Observe the shared capabilities entry, returning denied while unresolved. */
export function useDashboardCapabilitiesQuery(
  universeId: number,
  service: CustomDashboardService,
  options: UseDashboardCapabilitiesQueryOptions,
): DashboardCapabilitiesState {
  const query = useQuery<DashboardCapabilities>({
    queryKey: customDashboardQueryKeys.capabilities(universeId),
    queryFn: () =>
      service.getCapabilities?.(universeId) ?? Promise.resolve(DENIED_DASHBOARD_CAPABILITIES),
    staleTime: CAPABILITIES_STALE_TIME_MS,
    // Re-enable the app-wide-disabled focus refetch, still gated by staleTime.
    refetchOnWindowFocus: true,
    enabled: options.enabled && Number.isFinite(universeId) && universeId > 0,
  });

  return {
    capabilities: query.data ?? DENIED_DASHBOARD_CAPABILITIES,
    isResolved: query.data !== undefined,
    isError: query.isError && query.data === undefined,
  };
}
