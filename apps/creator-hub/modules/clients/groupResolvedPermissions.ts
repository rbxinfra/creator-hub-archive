import { PermissionsV2Api } from '@rbx/client-groups/v2';
import { createClientConfiguration } from './utils/createClientConfiguration';

const permissionsApi = new PermissionsV2Api(createClientConfiguration('groups', 'bedev1'));

export interface GroupResolvedPermissions {
  canViewAnnouncements?: boolean;
  canCreateAnnouncements?: boolean;
  canInviteMembers?: boolean;
  canKickMembers?: boolean;
  canBanMembers?: boolean;
  canCreateRoles?: boolean;
  canDeleteRoles?: boolean;
  canManageRelationships?: boolean;
  canSpendGroupFunds?: boolean;
  canViewRevenueDetails?: boolean;
  canConfigurePayouts?: boolean;
  canCreateItems?: boolean;
  canManageItems?: boolean;
  canCreateDevelopmentItems?: boolean;
  canManageGroupFeatures?: boolean;
  canManageExperiences?: boolean;
  canManageAssetPermissions?: boolean;
  canManageExperienceEvents?: boolean;
  canViewCommunityAnalytics?: boolean;
  canViewUniverseAnalytics?: boolean;
  canViewAuditLogs?: boolean;
  canManageForumCategories?: boolean;
  canManageKeywordBlockList?: boolean;
  canViewKeywordBlockList?: boolean;
  canConfigureGroupProfile?: boolean;
  canConfigureGroup?: boolean;
  canViewMemberList?: boolean;
}

export interface RoleResolvedPermissions {
  canAssign?: boolean;
  canEditPermissions?: boolean;
  canViewPermissions?: boolean;
  canEditMetadata?: boolean;
  canUpdatePosition?: boolean;
}

export type ResolvedRolePermissions = {
  entityId?: string;
  permissions?: RoleResolvedPermissions;
};

export async function getResolvedEntityPermissions(
  groupId: number,
  entityType: 'groups',
  entityId: string,
): Promise<GroupResolvedPermissions>;
export async function getResolvedEntityPermissions(
  groupId: number,
  entityType: 'roles',
  entityId: string,
): Promise<RoleResolvedPermissions>;
export async function getResolvedEntityPermissions(
  groupId: number,
  entityType: 'groups' | 'roles',
  entityId: string,
): Promise<GroupResolvedPermissions | RoleResolvedPermissions> {
  const response = await permissionsApi.v2GroupsGroupIdEntityTypeEntityIdPermissionsResolvedGet({
    groupId,
    entityType,
    entityId,
  });
  return response.permissions ?? {};
}

export async function getGroupResolvedPermissions(
  groupId: number,
): Promise<GroupResolvedPermissions> {
  return getResolvedEntityPermissions(groupId, 'groups', String(groupId));
}

export async function getResolvedRolePermissions(
  groupId: number,
): Promise<ResolvedRolePermissions[]> {
  const roles: ResolvedRolePermissions[] = [];
  let cursor: string | undefined;
  do {
    const page = await permissionsApi.v2GroupsGroupIdEntityTypePermissionsResolvedGet({
      groupId,
      entityType: 'roles',
      cursor,
    });
    roles.push(...(page.data ?? []));
    cursor = page.nextPageCursor ?? undefined;
  } while (cursor);
  return roles;
}
