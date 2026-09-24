import { useCallback } from 'react';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useGetOrganizationMapping,
  useGetOrganizationPermissionsByGroupId,
} from '@modules/react-query/organizations/organizationsQueries';

type FinanceActionsPermission = {
  canManageFinanceActions: boolean;
  isFinanceActionsPermissionError: boolean;
  isFinanceActionsPermissionLoading: boolean;
  retryFinanceActionsPermission: () => void;
};

export const useCanManageFinanceActions = (): FinanceActionsPermission => {
  const group = useCurrentGroup();
  const groupMappingQuery = useGetOrganizationMapping(group?.id);
  const permissionsQuery = useGetOrganizationPermissionsByGroupId(group?.id);
  const isGroup = group !== null;
  const refetchGroupMapping = groupMappingQuery.refetch;
  const refetchPermissions = permissionsQuery.refetch;
  const retryFinanceActionsPermission = useCallback(() => {
    if (groupMappingQuery.isError) {
      void refetchGroupMapping();
      return;
    }
    void refetchPermissions();
  }, [groupMappingQuery.isError, refetchGroupMapping, refetchPermissions]);

  return {
    canManageFinanceActions:
      !isGroup ||
      permissionsQuery.data?.isOwner === true ||
      permissionsQuery.data?.canConfigureRevenueDetails === true,
    isFinanceActionsPermissionError:
      isGroup && (groupMappingQuery.isError || permissionsQuery.isError),
    isFinanceActionsPermissionLoading:
      isGroup &&
      (groupMappingQuery.isPending ||
        (groupMappingQuery.data?.id !== undefined && permissionsQuery.isPending)),
    retryFinanceActionsPermission,
  };
};
