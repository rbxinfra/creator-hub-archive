import { useCallback } from 'react';
import { useGroups } from '@modules/providers/groups/GroupsProvider';

export default function useCurrentGroup() {
  const context = useGroups();
  const refreshPermissions = context.refreshPermissions;
  const refreshPermission = useCallback(async () => {
    await refreshPermissions?.();
  }, [refreshPermissions]);
  return {
    group: context.currentGroup,
    permissions: context.permissions,
    isOwner: context.isOwner === true,
    refreshPermission,
    isPermissionsLoading: context.isPermissionsLoading === true,
    permissionsError: context.permissionsError,
  };
}
