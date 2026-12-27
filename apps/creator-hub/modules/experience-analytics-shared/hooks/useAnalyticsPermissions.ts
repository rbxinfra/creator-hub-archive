'use memo';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import type { FeaturePermissionsResponse } from '@modules/clients/analytics';
import { developerAnalyticsAggregationsClient } from '@modules/clients/analytics';
import { getResponseFromError } from '@modules/clients/utils';

const ANALYTICS_PERMISSIONS_QUERY_KEY = 'analytics-permissions';
const INVALID_ANALYTICS_EXPERIENCE_PERMISSIONS_QUERY_SCOPE = 'invalid-experience';

const ANALYTICS_EXPERIENCE_PERMISSIONS = [
  'experienceHasPerformanceMonitoringAccess',
  'userCanViewAnalyticsForUniverse',
  'userCanManageAnalyticsAlertForUniverse',
  'canSaveCustomDashboards',
  'experienceHasExperimentationMinDau',
  'experienceHasNoInGameExperiment',
  'experienceHasInsightsAccess',
] as const;

export type AnalyticsExperiencePermission = (typeof ANALYTICS_EXPERIENCE_PERMISSIONS)[number];

export type AnalyticsExperiencePermissions = Record<AnalyticsExperiencePermission, boolean>;

const defaultAnalyticsExperiencePermissions: AnalyticsExperiencePermissions = {
  experienceHasPerformanceMonitoringAccess: false,
  userCanViewAnalyticsForUniverse: false,
  userCanManageAnalyticsAlertForUniverse: false,
  canSaveCustomDashboards: false,
  experienceHasExperimentationMinDau: false,
  experienceHasNoInGameExperiment: false,
  experienceHasInsightsAccess: false,
};

export type UseAnalyticsExperiencePermissionsResult = AnalyticsExperiencePermissions & {
  isPending: boolean;
  isError: boolean;
};

const getValidUniverseId = (universeId?: number): number | undefined => {
  return universeId !== undefined && universeId > 0 ? universeId : undefined;
};

const selectAnalyticsExperiencePermissions = (
  response: Partial<FeaturePermissionsResponse>,
): AnalyticsExperiencePermissions => {
  return {
    experienceHasPerformanceMonitoringAccess:
      response.experienceHasPerformanceMonitoringAccess === true,
    userCanViewAnalyticsForUniverse: response.userCanViewAnalyticsForUniverse === true,
    userCanManageAnalyticsAlertForUniverse:
      response.userCanManageAnalyticsAlertForUniverse === true,
    canSaveCustomDashboards: response.canSaveCustomDashboards === true,
    experienceHasExperimentationMinDau: response.experienceHasExperimentationMinDau === true,
    experienceHasNoInGameExperiment: response.experienceHasNoInGameExperiment === true,
    experienceHasInsightsAccess: response.experienceHasInsightsAccess === true,
  };
};

type AnalyticsExperiencePermissionsOptions = { retryOnMount?: boolean };

/**
 * The feature-permissions query itself, for callers that need the lookup's error (e.g. to tell
 * a 401 from a 5xx). Most callers should use {@link useAnalyticsExperiencePermissions} or
 * {@link useUniverseAnalyticsRequestGate}.
 */
export const useAnalyticsExperiencePermissionsQuery = (
  universeId: number,
  options?: AnalyticsExperiencePermissionsOptions,
) => {
  const validUniverseId = getValidUniverseId(universeId);

  return useQuery({
    queryKey: [
      ANALYTICS_PERMISSIONS_QUERY_KEY,
      validUniverseId ?? INVALID_ANALYTICS_EXPERIENCE_PERMISSIONS_QUERY_SCOPE,
    ],
    queryFn: async (): Promise<Partial<FeaturePermissionsResponse>> => {
      if (validUniverseId === undefined) {
        throw new Error('Feature permissions require a valid universe id.');
      }
      try {
        return await developerAnalyticsAggregationsClient.getfeaturePermissionsGetFeaturePermission(
          { universeId: validUniverseId },
        );
      } catch (error) {
        if (getResponseFromError(error)?.status === StatusCodes.FORBIDDEN) {
          return defaultAnalyticsExperiencePermissions;
        }
        throw error;
      }
    },
    select: selectAnalyticsExperiencePermissions,
    enabled: validUniverseId !== undefined,
    staleTime: Infinity,
    ...options,
  });
};

export const useAnalyticsExperiencePermissions = (
  universeId: number,
  options?: AnalyticsExperiencePermissionsOptions,
): UseAnalyticsExperiencePermissionsResult => {
  const query = useAnalyticsExperiencePermissionsQuery(universeId, options);

  return useMemo(
    () => ({
      ...(query.data ?? defaultAnalyticsExperiencePermissions),
      isPending: query.isPending,
      isError: query.isError,
    }),
    [query.data, query.isError, query.isPending],
  );
};

export type UniverseAnalyticsRequestGate = {
  /**
   * Send the request: the user can view the universe's analytics, or the permission lookup
   * failed for another reason (5xx, network error, timeout) and the endpoint should decide.
   */
  canRequest: boolean;
  /**
   * The lookup confirmed the user can't view the universe's analytics: it resolved with
   * `userCanViewAnalyticsForUniverse: false` (a 403 resolves that way) or failed with 401.
   */
  isDenied: boolean;
};

/**
 * Gate for requests that need view-analytics permission for a universe. A confirmed denial
 * skips the request, and a failed lookup doesn't. Both fields are false while the lookup is
 * pending or the universe id is invalid.
 */
export const useUniverseAnalyticsRequestGate = (
  universeId: number,
  options?: AnalyticsExperiencePermissionsOptions,
): UniverseAnalyticsRequestGate => {
  const { data, error, isError, isPending } = useAnalyticsExperiencePermissionsQuery(
    universeId,
    options,
  );

  if (isError) {
    // The query already resolves a 403 as denied permissions, so only a 401 is left to deny.
    const isDenied = getResponseFromError(error)?.status === StatusCodes.UNAUTHORIZED;
    return { canRequest: !isDenied, isDenied };
  }
  if (isPending) {
    return { canRequest: false, isDenied: false };
  }
  const canView = data.userCanViewAnalyticsForUniverse;
  return { canRequest: canView, isDenied: !canView };
};
