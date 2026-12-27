import type { GroupResolvedPermissions } from '@modules/clients/groupResolvedPermissions';

export type RevShareAccess = {
  canView: boolean;
  canManage: boolean;
};

export const FULL_REV_SHARE_ACCESS: RevShareAccess = {
  canView: true,
  canManage: true,
};

export const resolveRevShareAccess = (
  permissions: GroupResolvedPermissions | null | undefined,
): RevShareAccess => {
  const canManage = permissions?.canConfigurePayouts === true;
  const canView = canManage || permissions?.canViewRevenueDetails === true;
  return { canView, canManage };
};
