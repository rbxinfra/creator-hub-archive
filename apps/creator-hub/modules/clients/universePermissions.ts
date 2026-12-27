import { PermissionsV2Api } from '@rbx/client-groups/v2';
import { createClientConfiguration } from './utils/createClientConfiguration';

const permissionsApi = new PermissionsV2Api(createClientConfiguration('groups', 'bedev1'));

export interface UniversePermissions {
  canEdit?: boolean;
  canPublish?: boolean;
  canMonetize?: boolean;
  canViewAnalytics?: boolean;
  canDeleteDataStoreEntries?: boolean;
  canDeleteDataStores?: boolean;
  canListDataStores?: boolean;
  canCreateSecrets?: boolean;
  canDeleteSecrets?: boolean;
  canEditSecrets?: boolean;
  canManageWebhooks?: boolean;
  canManageAlerts?: boolean;
  canManageBans?: boolean;
}

export async function getUniversePermissions(
  universeId: string | number,
): Promise<UniversePermissions> {
  const response = await permissionsApi.v2EntityTypeEntityIdPermissionsResolvedGet({
    entityType: 'universes',
    entityId: String(universeId),
  });
  return response.permissions ?? {};
}
