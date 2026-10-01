import { useCustomDashboardLimits } from '../service/CustomDashboardServiceProvider';
import { useDashboardsListQuery } from './useDashboardsListQuery';

export type DashboardCreateCapState = {
  /** True until the full dashboard list has loaded, so the count is unknown. */
  readonly isPending: boolean;
  /** True when one more dashboard would exceed `maxDashboardsPerUniverse`. */
  readonly isAtCap: boolean;
  /** The effective cap, or `undefined` when the universe has no finite cap. */
  readonly limit: number | undefined;
};

type UseDashboardCreateCapOptions = {
  readonly enabled?: boolean;
};

/**
 * Per-universe dashboard cap shared by every path that adds a dashboard:
 * Create, Duplicate, the add-to-dashboard picker, and save-as-new.
 *
 * `can_create` is an authorization answer only; the server does not fold the
 * universe's dashboard count into it, and the API service does not count
 * before writing, so each create surface checks this before offering the
 * action.
 *
 * Reads the root (un-paged) list, which list-alls on API backends and shares
 * the side nav's cache. Hybrid lists carry `localItems`; hybrid creates write
 * to localStorage, so only local copies count toward the cap there.
 */
export function useDashboardCreateCap(
  universeId: number,
  options?: UseDashboardCreateCapOptions,
): DashboardCreateCapState {
  const { maxDashboardsPerUniverse } = useCustomDashboardLimits();
  const rootListQuery = useDashboardsListQuery(universeId, { enabled: options?.enabled });
  const data = rootListQuery.data;
  const limit = Number.isFinite(maxDashboardsPerUniverse) ? maxDashboardsPerUniverse : undefined;
  if (data === undefined) {
    return { isPending: true, isAtCap: false, limit };
  }
  const count = data.localItems !== undefined ? data.localItems.length : data.items.length;
  return {
    isPending: false,
    isAtCap: limit !== undefined && count >= limit,
    limit,
  };
}
