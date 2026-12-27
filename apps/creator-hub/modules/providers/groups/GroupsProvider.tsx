import type { FunctionComponent } from 'react';
import React, { useEffect, useContext, createContext, useMemo, useCallback } from 'react';
import { useRobloxAuthentication as useAuthentication } from '@rbx/auth';
import type { Group as TGroup } from '@rbx/client-creator-home-api/v1';
import { useLocalStorage } from '@rbx/react-utilities';
import type {
  getResolvedRolePermissions,
  GroupResolvedPermissions,
} from '@modules/clients/groupResolvedPermissions';
import type { getUniversePermissions } from '@modules/clients/universePermissions';
import useGetGroupsList from '@modules/react-query/creatorHome/creatorHomeQueries';
import {
  useGroupOwnershipQuery,
  useGroupPermissionFetchers,
  useGroupResolvedPermissionsQuery,
} from '@modules/react-query/groups/resolvedPermissionsQueries';
import calculatePriorityValue from './utils/calculatePriorityValue';
import isCachedGroupList from './utils/isCachedGroupList';

type GroupData = Record<
  string,
  {
    lastSelected: number;
    priority: number;
  }
>;

export type TGroupsContext = {
  fetchGroupPermissions?: (groupId: number) => Promise<GroupResolvedPermissions>;
  fetchRolePermissions?: typeof getResolvedRolePermissions;
  fetchUniversePermissions?: typeof getUniversePermissions;
  permissions?: GroupResolvedPermissions;
  isPermissionsLoading?: boolean;
  permissionsError?: Error | null;
  refreshPermissions?: () => Promise<unknown>;
  isOwner?: boolean;
  groups: TGroup[] | null;
  isFetched: boolean;
  /** A successful query supplied the list; cached fallback data cannot prove a group is absent. */
  isGroupListAuthoritative?: boolean;
  groupData: GroupData;
  currentGroup: TGroup | null;
  refreshGroups: ReturnType<typeof useGetGroupsList>['refetch'];
  setCurrentGroup: (groupId: number | null) => void;
};

const GroupsContext = createContext<TGroupsContext | null>(null);

export const useGroups = () => {
  const context = useContext(GroupsContext);
  if (context === null) {
    throw new Error('useGroups must be used within a GroupsProvider');
  }
  return context;
};

export const useCurrentGroup = () => {
  const context = useContext(GroupsContext);
  if (context === null) {
    throw new Error('useCurrentGroup must be used within a GroupsProvider');
  }
  return context.currentGroup;
};

export const MockedGroupsProvider: FunctionComponent<React.PropsWithChildren<TGroupsContext>> = ({
  children,
  ...args
}) => {
  return <GroupsContext.Provider value={args}>{children}</GroupsContext.Provider>;
};

export const GroupsProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const { user } = useAuthentication();
  const permissionFetchers = useGroupPermissionFetchers();
  const { data, isLoading, isSuccess, refetch } = useGetGroupsList();
  const [cachedGroups, setCachedGroups] = useLocalStorage<TGroup[] | string | null>(
    `creatorHubGroups.${user?.id}`,
    null,
  );
  const [currentGroupId, setCurrentGroupId] = useLocalStorage<number | null>(
    `creatorHubGroup.${user?.id}`,
    null,
  );
  const [groupData, setGroupData] = useLocalStorage<GroupData>(
    `creatorHubGroupData.${user?.id}`,
    {},
  );

  const setCurrentGroup = useCallback(
    (id: number | null) => {
      setCurrentGroupId(id);
      const key = id ?? 'user';
      setGroupData((prev) => {
        const current = {
          lastSelected: Date.now(),
          priority: 1,
        };
        if (prev[key]) {
          const { priority, lastSelected } = prev[key];
          // Value is stored in local storage. Type checking in case it gets malformed.
          if (
            typeof priority === 'number' &&
            !Number.isNaN(priority) &&
            typeof lastSelected === 'number' &&
            !Number.isNaN(lastSelected)
          ) {
            current.priority = calculatePriorityValue(priority, lastSelected);
          }
        }

        return {
          ...prev,
          [key]: current,
        };
      });
    },
    [setCurrentGroupId, setGroupData],
  );

  const groups = useMemo(() => {
    if (data?.groups) {
      return data?.groups;
    }

    if (cachedGroups === null) {
      return [];
    }

    try {
      const parsedGroups: unknown =
        typeof cachedGroups === 'string' ? JSON.parse(cachedGroups) : cachedGroups;
      return isCachedGroupList(parsedGroups) ? parsedGroups : [];
    } catch {
      return [];
    }
  }, [cachedGroups, data?.groups]);

  const currentGroup = useMemo(() => {
    return currentGroupId ? (groups.find(({ id }) => id === currentGroupId) ?? null) : null;
  }, [currentGroupId, groups]);

  const selectedGroupId = currentGroup?.id;
  const userId = user?.id;
  const isGroupListAuthoritative = isSuccess && Array.isArray(data?.groups) && Boolean(userId);
  const {
    data: permissions,
    error: permissionsError,
    isPending: isPermissionsPending,
    refetch: refetchPermissions,
  } = useGroupResolvedPermissionsQuery(selectedGroupId, userId);
  const {
    data: ownership,
    isPending: isOwnershipPending,
    refetch: refetchOwnership,
  } = useGroupOwnershipQuery(selectedGroupId, userId);

  const refreshPermissions = useCallback(() => {
    if (selectedGroupId == null || userId == null) {
      return Promise.resolve();
    }
    return Promise.all([refetchPermissions(), refetchOwnership()]);
  }, [refetchOwnership, refetchPermissions, selectedGroupId, userId]);

  useEffect(() => {
    if (user?.id && data?.groups && !isLoading) {
      setCachedGroups(data?.groups);
    }
  }, [data?.groups, groups, isLoading, setCachedGroups, user?.id]);

  const value = useMemo(
    () => ({
      groups,
      currentGroup,
      groupData,
      isFetched: !isLoading && Boolean(userId),
      isGroupListAuthoritative,
      refreshGroups: refetch,
      setCurrentGroup,
      ...permissionFetchers,
      permissions,
      isOwner: userId != null && ownership?.owner?.userId === userId,
      isPermissionsLoading: currentGroup != null && (isPermissionsPending || isOwnershipPending),
      permissionsError,
      refreshPermissions,
    }),
    [
      currentGroup,
      groupData,
      groups,
      isGroupListAuthoritative,
      isLoading,
      isOwnershipPending,
      isPermissionsPending,
      ownership,
      permissionFetchers,
      permissions,
      permissionsError,
      refetch,
      refreshPermissions,
      setCurrentGroup,
      userId,
    ],
  );
  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>;
};
