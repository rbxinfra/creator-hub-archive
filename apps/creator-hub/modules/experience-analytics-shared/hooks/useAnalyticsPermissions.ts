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

export const useAnalyticsExperiencePermissions = (
  universeId: number,
  options?: { retryOnMount?: boolean },
): UseAnalyticsExperiencePermissionsResult => {
  const validUniverseId = getValidUniverseId(universeId);

  const query = useQuery({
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

  return useMemo(
    () => ({
      ...(query.data ?? defaultAnalyticsExperiencePermissions),
      isPending: query.isPending,
      isError: query.isError,
    }),
    [query.data, query.isError, query.isPending],
  );
};
