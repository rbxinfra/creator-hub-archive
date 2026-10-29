import { useCallback } from 'react';
import { CreatorType } from '@modules/miscellaneous/common';
import { useGroupPermissionFetchers } from '@modules/react-query/groups/resolvedPermissionsQueries';
import type { TCreator } from '../providers/CreatorProvider';

export type TCanViewExperienceAnalytics = (universeId: number) => Promise<boolean>;

// Universe ID 0 means there is no experience to request analytics for.
const canViewOwnAnalytics: TCanViewExperienceAnalytics = (universeId) =>
  Promise.resolve(universeId !== 0);

/**
 * Returns a factory that builds a per-universe `canViewAnalytics` check for the Home creator
 * context, so Home only requests analytics the user is allowed to see.
 *
 * - User context: Home lists the user's own experiences, and the owner can always view
 *   analytics, so no permission request is made.
 * - Group context: a group-wide `canViewUniverseAnalytics` grant covers every group experience.
 *   The group lookup shares its query key with `GroupsProvider`, so it is normally already cached.
 *   Otherwise the universe's resolved permissions decide.
 *
 * Lookups go through `useGroupPermissionFetchers`, so they reuse the shared React Query keys and
 * stale time with every other page that checks universe permissions.
 *
 * If a lookup fails, the check fails open and returns `true`. The analytics request then runs as
 * it did before this check existed, so a groups-api error never hides analytics from a user who
 * has access.
 */
const useExperienceAnalyticsPermission = () => {
  const { fetchGroupPermissions, fetchUniversePermissions } = useGroupPermissionFetchers();

  return useCallback(
    (creator: TCreator): TCanViewExperienceAnalytics => {
      const groupId = Number(creator.id);
      if (creator.type !== CreatorType.Group || !groupId) {
        return canViewOwnAnalytics;
      }

      // Started once per Home load, before the experience list resolves, so it runs in parallel.
      const hasGroupWideAnalyticsPromise = fetchGroupPermissions(groupId).then(
        (permissions) => permissions.canViewUniverseAnalytics === true,
        () => false,
      );

      return async (universeId: number) => {
        if (!universeId) {
          return false;
        }
        if (await hasGroupWideAnalyticsPromise) {
          return true;
        }
        try {
          const permissions = await fetchUniversePermissions(universeId);
          return permissions.canViewAnalytics === true;
        } catch {
          return true;
        }
      };
    },
    [fetchGroupPermissions, fetchUniversePermissions],
  );
};

export default useExperienceAnalyticsPermission;
