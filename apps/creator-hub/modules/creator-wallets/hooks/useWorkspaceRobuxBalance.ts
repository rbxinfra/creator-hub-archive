import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import economyClient from '@modules/clients/economy';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { creatorWalletsKeys } from './useCreatorWalletsApi';

export type RobuxBalanceScope = { type: 'user'; id: number } | { type: 'group'; id: number };

export const useWorkspaceRobuxBalance = () => {
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const groupId = currentGroup?.id;
  const userId = user?.id;
  const scope = useMemo<RobuxBalanceScope | null>(
    () => (groupId ? { type: 'group', id: groupId } : userId ? { type: 'user', id: userId } : null),
    [groupId, userId],
  );

  const query = useQuery({
    queryKey: creatorWalletsKeys.robuxBalance(scope?.type, scope?.id),
    queryFn: async () => {
      if (!scope) {
        return null;
      }
      const response =
        scope.type === 'group'
          ? await economyClient.getGroupCurrency(scope.id)
          : await economyClient.getUserCurrency(scope.id);
      return response.robux ?? null;
    },
    enabled: scope !== null,
  });

  return {
    robux: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    scope,
  };
};

export default useWorkspaceRobuxBalance;
