import type { RobloxGroupsApiGroupMembershipResponse } from '@rbx/client-groups/v2';
import type { TGroup } from '@modules/authentication/types';

export function toLicenseOwnerGroup(groupData: RobloxGroupsApiGroupMembershipResponse): TGroup {
  return {
    id: groupData.group?.id ?? 0,
    name: groupData.group?.name ?? '',
    roleSetName: groupData.role?.name ?? '',
    createdAt: new Date(0),
  };
}
