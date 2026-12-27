import type { FunctionComponent } from 'react';
import React, { useEffect, useState, useContext, createContext, useMemo } from 'react';
import type { TUser } from '@modules/authentication/types';
import { CreatorType } from '@modules/miscellaneous/common';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import { getGroupMembership } from '../utils/apiUtils';

export type TCreator = { type: CreatorType; name: string; id: string };
export type TPermissions = {
  canManageGames: boolean;
  canViewGameAnalytics: boolean;
  canManageAvatarItems: boolean;
};
export type TCreatorContext = {
  context: TCreator;
  permissions: TPermissions | null;
};

const CreatorContext = createContext<TCreatorContext>({
  context: { id: '', name: '', type: CreatorType.User },
  permissions: null,
});

export const useCreator = () => {
  const { permissions, context } = useContext(CreatorContext);
  return { permissions, context };
};

type TCreatorProviderProps = {
  user: TUser;
};
export const CreatorProvider: FunctionComponent<React.PropsWithChildren<TCreatorProviderProps>> = ({
  user,
  children,
}) => {
  const { currentGroup } = useGroups();
  const [permissions, setPermissions] = useState<TPermissions | null>(null);

  const context = useMemo(() => {
    return currentGroup
      ? {
          id: String(currentGroup.id ?? ''),
          name: currentGroup.name ?? '',
          type: CreatorType.Group,
        }
      : {
          id: String(user.id ?? ''),
          name: user.name ?? '',
          type: CreatorType.User,
        };
  }, [currentGroup, user.id, user.name]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setPermissions(null);
        if (context.type === CreatorType.User) {
          setPermissions({
            canManageGames: true,
            canViewGameAnalytics: true,
            canManageAvatarItems: true,
          });
        } else {
          const {
            groupEconomyPermissions: { viewAnalytics, manageGroupGames, manageItems },
          } = await getGroupMembership(context.id);

          setPermissions({
            canManageGames: manageGroupGames,
            canViewGameAnalytics: viewAnalytics,
            canManageAvatarItems: manageItems,
          });
        }
      } catch {
        setPermissions(null);
      }
    };
    void loadData();
  }, [context]);

  const memoizedContextValue = useMemo(
    () => ({
      context,
      permissions,
    }),
    [context, permissions],
  );
  return <CreatorContext.Provider value={memoizedContextValue}>{children}</CreatorContext.Provider>;
};
