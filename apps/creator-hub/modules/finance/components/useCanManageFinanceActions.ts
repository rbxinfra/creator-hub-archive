import { useCallback } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useGroupResolvedPermissionsQuery } from '@modules/react-query/groups/resolvedPermissionsQueries';

type FinanceActionsPermission = {
  canManageFinanceActions: boolean;
  isFinanceActionsPermissionError: boolean;
  isFinanceActionsPermissionLoading: boolean;
  retryFinanceActionsPermission: () => void;
};

export const useCanManageFinanceActions = (): FinanceActionsPermission => {
  const group = useCurrentGroup();
  const { user } = useAuthentication();
  const permissionsQuery = useGroupResolvedPermissionsQuery(group?.id, user?.id);
  const isGroup = group !== null;
  const { refetch } = permissionsQuery;
  const retryFinanceActionsPermission = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    canManageFinanceActions: !isGroup || permissionsQuery.data?.canConfigurePayouts === true,
    isFinanceActionsPermissionError: isGroup && permissionsQuery.isError,
    isFinanceActionsPermissionLoading: isGroup && permissionsQuery.isPending,
    retryFinanceActionsPermission,
  };
};
