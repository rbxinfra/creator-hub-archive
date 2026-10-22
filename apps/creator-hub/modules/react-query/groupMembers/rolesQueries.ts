import type { QueryClient } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import type { Invitation } from '@modules/clients/organizationApi';
import organizationApiClient from '@modules/clients/organizationApi';
import usersClient from '@modules/clients/users';

const ORGANIZATIONS_ROLES_KEY_PREFIX = 'organizationsApi_roles_';

export const useGetInvitationsWithRole = (
  organizationId?: string,
  roleId?: string,
  pageToken?: string | null,
  maxPageSize?: number,
  isDefault?: boolean,
) => {
  return useQuery({
    enabled: !!organizationId || !!roleId,
    queryKey: [
      `${ORGANIZATIONS_ROLES_KEY_PREFIX}invitationsWithRole`,
      organizationId,
      roleId,
      isDefault,
      pageToken,
      maxPageSize,
    ],
    queryFn: async () => {
      if (!organizationId || !roleId) {
        return undefined;
      }
      let invitationsWithRole;
      if (isDefault) {
        invitationsWithRole =
          await organizationApiClient.invitationClient.getInvitationsByOrganizationId(
            organizationId,
            pageToken ?? undefined,
            maxPageSize,
          );
      } else {
        invitationsWithRole = await organizationApiClient.roleClient.getInvitationsWithRole(
          organizationId,
          roleId,
          pageToken ?? undefined,
          maxPageSize,
        );
      }
      const invitationRoles = await Promise.all(
        invitationsWithRole.invitations.map(async (invitation: Invitation) => {
          if (!invitation.id) {
            return null;
          }
          const roleIdsByInvitation =
            await organizationApiClient.invitationClient.getRoleIdsByInvitationId(
              organizationId,
              invitation.id,
            );
          return {
            userId: invitation.recipientUserId ?? '',
            roleIds: roleIdsByInvitation?.roleIds ?? [],
            invitationId: invitation.id,
          };
        }),
      );
      const userIds = invitationsWithRole.invitations.map((invitation: Invitation) =>
        invitation?.recipientUserId ? Number.parseInt(invitation.recipientUserId, 10) : -1,
      );
      const usersResponse = await usersClient.getUsersByIds(userIds);
      const invitationsUserMap = new Map(
        usersResponse.data?.map((user) => [`${user.id ?? 0}`, user]),
      );
      const invitationsPageToken = invitationsWithRole.pageToken;
      return { invitationRoles, invitationsUserMap, invitationsPageToken };
    },
  });
};

export const invalidateInvitationQueries = (
  queryClient: QueryClient,
  organizationId: string,
  roleIds?: string[] | null,
) => {
  void queryClient.invalidateQueries({
    predicate(query) {
      return !!(
        (query.queryKey[0] === `${ORGANIZATIONS_ROLES_KEY_PREFIX}invitationsWithRole` ||
          query.queryKey[0] === `${ORGANIZATIONS_ROLES_KEY_PREFIX}invitationsByRole`) &&
        query.queryKey[1] === organizationId &&
        (query.queryKey[3] === true ||
          (typeof query.queryKey[2] === 'string' && roleIds?.includes(query.queryKey[2])))
      );
    },
  });
};
