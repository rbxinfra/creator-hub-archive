import { StatusCodes } from '@rbx/core';
import { getResponseFromError } from '@modules/clients/utils';
import { useAnalyticsExperiencePermissionsQuery } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';

export type AnalyticsAlertReadPermissions = {
  /** Enrolled universe, and view-analytics or manage-alerts permission. */
  canListAlerts: boolean;
  /** Enrolled universe, and view-analytics permission. */
  canListIncidents: boolean;
  isPending: boolean;
};

/**
 * Read permissions for a universe's alerts, matching the alert control plane's
 * checks so we don't send requests that it rejects with 403:
 * - The universe must be enrolled in performance monitoring
 *   (`experienceHasPerformanceMonitoringAccess`); every alert route checks this.
 * - The alert list needs view-analytics or manage-alerts permission.
 * - The incident list needs view-analytics permission.
 *
 * Reuses the analytics feature-permissions query that the experience
 * navigation already loads. If that lookup fails with 401, both permissions
 * are denied (a 403 already resolves as all-false permissions). If it fails
 * for another reason (5xx, network error), both fall back to `true` and the
 * alert control plane makes the decision.
 */
export default function useAnalyticsAlertReadPermissions(
  universeId: number | undefined,
): AnalyticsAlertReadPermissions {
  // Tables and charts mount after the page's permission check settles, so retrying a failed
  // lookup when they mount would put the page back into loading.
  const { data, error, isError, isPending } = useAnalyticsExperiencePermissionsQuery(
    universeId ?? uninitializedUniverseId,
    { retryOnMount: false },
  );

  if (isError) {
    const canRequest = getResponseFromError(error)?.status !== StatusCodes.UNAUTHORIZED;
    return { canListAlerts: canRequest, canListIncidents: canRequest, isPending: false };
  }
  if (isPending) {
    return { canListAlerts: false, canListIncidents: false, isPending: true };
  }

  const {
    experienceHasPerformanceMonitoringAccess,
    userCanViewAnalyticsForUniverse,
    userCanManageAnalyticsAlertForUniverse,
  } = data;
  return {
    canListAlerts:
      experienceHasPerformanceMonitoringAccess &&
      (userCanViewAnalyticsForUniverse || userCanManageAnalyticsAlertForUniverse),
    canListIncidents: experienceHasPerformanceMonitoringAccess && userCanViewAnalyticsForUniverse,
    isPending: false,
  };
}
