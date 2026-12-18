import type { UnifiedLogger } from '@rbx/unified-logger';

export enum OrganizationsEventName {
  ClickOrgsInviteMember = 'clickOrgsInviteMember',
  ClickOrgsUninviteMember = 'clickOrgsUninviteMember',
  ClickOrgsRemoveMember = 'clickOrgsRemoveMember',
  ClickOrgsAddRoleToMember = 'clickOrgsAddRoleToMember',
  ClickOrgsRemoveRoleFromMember = 'clickOrgsRemoveRoleFromMember',
  ClickOrgsCreateRole = 'clickOrgsCreateRole',
  ClickOrgsDeleteRole = 'clickOrgsDeleteRole',
  ClickOrgsUpdateRolePermissions = 'clickOrgsUpdateRolePermissions',
  ClickOrgsAddMemberToRole = 'clickOrgsAddMemberToRole',
  ClickOrgsRemoveMemberFromRole = 'clickOrgsRemoveMemberFromRole',
  ClickOrgsUpdateGroupProfile = 'clickOrgsUpdateGroupProfile',
  ClickOrgsConfirmOneTimePayout = 'clickOrgsConfirmOneTimePayout',
  ClickOrgsConfirmRecurringPayout = 'clickOrgsConfirmRecurringPayout',
  ClickOrgsOpenDeactivateGroupDialog = 'clickOrgsOpenDeactivateGroupDialog',
  ClickOrgsCancelDeactivateGroupDialog = 'clickOrgsCancelDeactivateGroupDialog',
  ClickOrgsConfirmDeactivateGroup = 'clickOrgsConfirmDeactivateGroup',
  ClickOrgsDeactivateGroupResult = 'clickOrgsDeactivateGroupResult',
  ClickOrgsDeactivateGroupEligibilityResult = 'clickOrgsDeactivateGroupEligibilityResult',
}

export const logOrganizationsEvent = (
  client: UnifiedLogger,
  eventName: OrganizationsEventName,
  params: Record<string, string> = {},
) => {
  client.logClickEvent({
    eventName,
    parameters: { ...params },
  });
};
