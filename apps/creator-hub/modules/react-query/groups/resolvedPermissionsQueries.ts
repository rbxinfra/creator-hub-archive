import { useCallback, useMemo } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRobloxAuthentication as useAuthentication } from '@rbx/auth';
import {
  getGroupResolvedPermissions,
  getResolvedRolePermissions,
} from '@modules/clients/groupResolvedPermissions';
import groupsClient from '@modules/clients/groups';
import { getUniversePermissions } from '@modules/clients/universePermissions';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';

// Permissions don't change often enough to justify refetching on every call within a page session.
export const PERMISSIONS_STALE_TIME_MS = 60_000;

export const groupPermissionsQueryKey = (groupId: number | undefined, userId: number | undefined) =>
  ['groups', groupId, userId, 'resolved-permissions'] as const;

const groupOwnershipQueryKey = (groupId: number | undefined, userId: number | undefined) =>
  ['groups', groupId, userId, 'owner'] as const;

const ownsAnyGroupQueryKey = (userId: number | undefined) =>
  ['groups', 'users', userId, 'owns-any-group'] as const;

const groupRolesPermissionsQueryKey = (groupId: number | undefined, userId: number | undefined) =>
  ['groups', groupId, userId, 'roles', 'resolved-permissions'] as const;

const universePermissionsQueryKey = (
  universeId: string | number | undefined,
  userId: number | undefined,
) =>
  [
    'universe-resolved-permissions',
    userId,
    typeof universeId === 'undefined' ? universeId : String(universeId),
  ] as const;

export function useGroupPermissionFetchers() {
  const { user } = useAuthentication();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const fetchUniversePermissions = useCallback(
    (universeId: string | number) =>
      queryClient.fetchQuery({
        queryKey: universePermissionsQueryKey(universeId, userId),
        queryFn: () => getUniversePermissions(universeId),
        staleTime: PERMISSIONS_STALE_TIME_MS,
      }),
    [queryClient, userId],
  );
  const fetchGroupPermissions = useCallback(
    (groupId: number) =>
      queryClient.fetchQuery({
        queryKey: groupPermissionsQueryKey(groupId, userId),
        queryFn: () => getGroupResolvedPermissions(groupId),
        staleTime: PERMISSIONS_STALE_TIME_MS,
      }),
    [queryClient, userId],
  );
  const fetchRolePermissions = useCallback(
    (groupId: number) =>
      queryClient.fetchQuery({
        queryKey: groupRolesPermissionsQueryKey(groupId, userId),
        queryFn: () => getResolvedRolePermissions(groupId),
        staleTime: PERMISSIONS_STALE_TIME_MS,
      }),
    [queryClient, userId],
  );
  return useMemo(
    () => ({
      fetchGroupPermissions,
      fetchRolePermissions,
      fetchUniversePermissions,
    }),
    [fetchGroupPermissions, fetchRolePermissions, fetchUniversePermissions],
  );
}

export function useGroupResolvedPermissionsQuery(
  groupId: number | undefined,
  userId: number | undefined,
) {
  return useQuery({
    queryKey: groupPermissionsQueryKey(groupId, userId),
    queryFn: groupId && userId ? () => getGroupResolvedPermissions(groupId) : skipToken,
    staleTime: PERMISSIONS_STALE_TIME_MS,
  });
}

export function useUniversePermissions(universeId: string | number | undefined) {
  const { user } = useAuthentication();
  const userId = user?.id;

  return useQuery({
    queryKey: universePermissionsQueryKey(universeId, userId),
    queryFn:
      typeof universeId !== 'undefined' && universeId !== uninitializedUniverseId
        ? () => getUniversePermissions(universeId)
        : skipToken,
    staleTime: PERMISSIONS_STALE_TIME_MS,
  });
}

export function useGroupOwnershipQuery(groupId: number | undefined, userId: number | undefined) {
  return useQuery({
    queryKey: groupOwnershipQueryKey(groupId, userId),
    queryFn: groupId && userId ? () => groupsClient.getGroupInfo(groupId) : skipToken,
  });
}

/**
 * Whether userId owns at least one group, or null when the lookup failed. Compares the group's
 * owner rather than the role rank, since a group owner's role isn't guaranteed to be the 255 rank.
 */
export function useOwnsAnyGroupQuery(userId: number | undefined) {
  return useQuery({
    queryKey: ownsAnyGroupQueryKey(userId),
    queryFn: userId
      ? async (): Promise<boolean | null> => {
          try {
            // Include locked groups: a transfer to a group that has since been locked can still be
            // read and declined by its owner.
            const { data } = await groupsClient.getUsersGroupRoles(userId, { includeLocked: true });
            return (data ?? []).some(({ group }) => group?.owner?.userId === userId);
          } catch {
            // Callers fall back to their old behavior when this is unknown. Caching the failure
            // keeps a later caller (the left nav after the Overview page) from retrying it and
            // re-sending the request that depends on it.
            return null;
          }
        }
      : skipToken,
    staleTime: PERMISSIONS_STALE_TIME_MS,
  });
}

export function useGroupRolesResolvedPermissions(groupId: number | undefined) {
  const { user } = useAuthentication();
  const userId = user?.id;

  return useQuery({
    queryKey: groupRolesPermissionsQueryKey(groupId, userId),
    queryFn: groupId && userId ? () => getResolvedRolePermissions(groupId) : skipToken,
    staleTime: PERMISSIONS_STALE_TIME_MS,
  });
}
