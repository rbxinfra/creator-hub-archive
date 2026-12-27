import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { V2GroupsGroupIdUsersGetLimitEnum } from '@rbx/client-groups/v2';
import { useAuthentication } from '@modules/authentication/providers';
import groupsClient from '@modules/clients/groups';
import organizationApiClient from '@modules/clients/organizationApi';
import type { User } from '@modules/clients/users';
import usersClient from '@modules/clients/users';
import useCurrentOrganization from '@modules/group/hooks/useCurrentOrganization';
import useGetUsersFriends from '@modules/react-query/friends/friendsQuery';
import { useGetGroupMembers } from '@modules/react-query/groupMembers/groupMembersQueries';
import { useGetInvitationsByOrganizationId } from '@modules/react-query/groupMembers/invitationsQueries';
import useFriendsBatchRequester from './useFriendsBatchRequester';

const MAX_FETCH_SIZE = V2GroupsGroupIdUsersGetLimitEnum.NUMBER_100;

type TUseCurrentGroupUtilsProps = {
  overrideFetchAllInvitedUsersAndMembers?: boolean;
};

const useCurrentGroupUtils = ({
  overrideFetchAllInvitedUsersAndMembers,
}: TUseCurrentGroupUtilsProps = {}) => {
  const cacheState = useRef<{
    invitations: boolean;
    membership: boolean;
    friendship: boolean;
  }>({
    invitations: false,
    membership: false,
    friendship: false,
  });

  const [allInvitedUsersAndMembers, setAllInvitedUsersAndMembers] = useState<User[] | undefined>();
  // Whether we've settled the prefetch decision: either the full list loaded, or we
  // determined it won't be prefetched (org too large / missing data / not requested).
  const [hasResolvedAllInvitedUsersAndMembers, setHasResolvedAllInvitedUsersAndMembers] =
    useState(false);

  const orgMembersCache = useRef<Map<string, boolean>>(new Map());
  const orgInvitationsCache = useRef<Map<string, string | undefined>>(new Map());
  const orgFriendshipCache = useRef<Map<string, boolean>>(new Map());

  const { user } = useAuthentication();
  const { organization } = useCurrentOrganization();
  const checkFriendship = useFriendsBatchRequester();

  const groupId = organization?.groupId ? parseInt(organization.groupId, 10) : undefined;
  const organizationId = organization?.id;
  const authenticatedUserId = user?.id;

  const { data: invitations, isFetching: isInvitationsFetching } =
    useGetInvitationsByOrganizationId(organization?.id, undefined, MAX_FETCH_SIZE);
  const { data: groupMembers, isFetching: isGroupMembersFetching } = useGetGroupMembers(
    organization?.groupId,
    MAX_FETCH_SIZE,
  );
  const { data: friends, isFetching: isFriendsFetching } = useGetUsersFriends(authenticatedUserId);

  const isFetching =
    !groupId ||
    !organizationId ||
    !authenticatedUserId ||
    isInvitationsFetching ||
    isGroupMembersFetching ||
    isFriendsFetching;

  const fetchAllInvitedUsersAndMembers = useCallback(async () => {
    const allUserIds = Array.from(orgMembersCache.current.keys())
      .concat(Array.from(orgInvitationsCache.current.keys()))
      .map((id) => parseInt(id, 10));
    try {
      const allUsers = await usersClient.getUsersByIds(allUserIds);
      setAllInvitedUsersAndMembers(allUsers.data);
    } catch {
      // in case of failure, we fallback to the uncached flow
      setAllInvitedUsersAndMembers(undefined);
    } finally {
      setHasResolvedAllInvitedUsersAndMembers(true);
    }
  }, []);

  const shouldFetchAllInvitedUsersAndMembers = overrideFetchAllInvitedUsersAndMembers === true;

  const isUserInGroup = useCallback(
    async (userId: number): Promise<boolean> => {
      if (cacheState.current.membership) {
        return orgMembersCache.current.get(userId.toString()) ?? false;
      }

      try {
        const rolesResponse = await groupsClient.getUsersGroupRoles(userId);
        const group = rolesResponse.data?.filter((role) => role.group?.id === groupId);
        const isInGroup = group?.length !== 0;
        return isInGroup;
      } catch {
        return false;
      }
    },
    [groupId],
  );

  const getUserInvitationId = useCallback(
    async (userId: number): Promise<string | undefined> => {
      if (cacheState.current.invitations) {
        return orgInvitationsCache.current.get(userId.toString());
      }

      if (!organizationId) {
        return undefined;
      }

      try {
        const userInvitation =
          await organizationApiClient.userClient.getUserInvitationByOrganization(
            organizationId,
            `${userId}`,
          );
        return userInvitation.id;
      } catch {
        return undefined;
      }
    },
    [organizationId],
  );

  const isUserInvited = useCallback(
    async (userId: number): Promise<boolean> => !!(await getUserInvitationId(userId)),
    [getUserInvitationId],
  );

  const isUserFriend = useCallback(
    async (userId: number): Promise<boolean> => {
      if (cacheState.current.friendship) {
        return orgFriendshipCache.current.get(userId.toString()) ?? false;
      }

      try {
        const isFriend = await checkFriendship(userId);
        return isFriend;
      } catch {
        return false;
      }
    },
    [checkFriendship],
  );

  useEffect(() => {
    if (isFetching) {
      return;
    }

    cacheState.current = {
      invitations: !!invitations && invitations.invitations.length < MAX_FETCH_SIZE,
      membership: !!groupMembers && (groupMembers.data?.length ?? 0) < MAX_FETCH_SIZE,
      friendship: !!friends && friends.length < 200, // useGetUsersFriends returns max 200 friends
    };

    // set cache values
    orgMembersCache.current = new Map(
      groupMembers?.data?.flatMap((member) =>
        member.user?.userId != null ? [[member.user.userId.toString(), true] as const] : [],
      ),
    );

    orgInvitationsCache.current = new Map(
      invitations?.invitations
        .filter(
          (invitation): invitation is typeof invitation & { recipientUserId: string } =>
            invitation.recipientUserId != null,
        )
        .map((invitation) => [invitation.recipientUserId, invitation.id]) ?? [],
    );

    orgFriendshipCache.current = new Map(
      friends
        ?.filter((friend): friend is typeof friend & { id: number } => friend.id != null)
        .map((friend) => [friend.id.toString(), true]) ?? [],
    );

    const hasNecessaryDataToFetchInvitedUsersAndMembers =
      cacheState.current.membership && cacheState.current.invitations;

    // prefetch all invited users and members if we have the necessary data
    if (hasNecessaryDataToFetchInvitedUsersAndMembers && shouldFetchAllInvitedUsersAndMembers) {
      void fetchAllInvitedUsersAndMembers();
    } else {
      // no prefetch will run (org too large, missing data, or not requested) — the
      // full-list load is settled, so consumers should stop showing a loading state.
      setHasResolvedAllInvitedUsersAndMembers(true);
    }
  }, [
    isFetching,
    fetchAllInvitedUsersAndMembers,
    friends,
    invitations,
    groupMembers,
    shouldFetchAllInvitedUsersAndMembers,
  ]);

  // True while the prefetched full member/invitee list is still being determined or loaded.
  // Lets consumers show a loading state (instead of an empty "no results") on an empty
  // dropdown until the members arrive, fixing the all-vs-nothing timing race.
  const isLoadingAllInvitedUsersAndMembers =
    shouldFetchAllInvitedUsersAndMembers && !hasResolvedAllInvitedUsersAndMembers;

  const returnValue = useMemo(
    () => ({
      isUserInGroup,
      isUserInvited,
      isUserFriend,
      allInvitedUsersAndMembers,
      isLoadingAllInvitedUsersAndMembers,
      isFetching,
    }),
    [
      isUserInGroup,
      isUserInvited,
      isUserFriend,
      allInvitedUsersAndMembers,
      isLoadingAllInvitedUsersAndMembers,
      isFetching,
    ],
  );

  return returnValue;
};
export default useCurrentGroupUtils;
