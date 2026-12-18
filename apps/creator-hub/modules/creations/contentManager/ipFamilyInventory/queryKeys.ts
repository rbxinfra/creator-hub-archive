import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';

const rootIpFamilyInventoryKey = 'am_ipFamilyInventory';
export const LIST_IP_FAMILY_INVENTORY = (
  ipFamilyId: string,
  pageSize: number,
  pageToken: string | undefined,
  query: string,
  assetTypes: readonly CreatorInventoryAssetType[],
) => [rootIpFamilyInventoryKey, ipFamilyId, pageSize, pageToken ?? '', query, ...assetTypes];
export const LIST_IP_FAMILY_INVENTORY_EDITABLE_ASSET_IDS = (
  userId: number | undefined,
  assetIds: readonly number[],
) => [`${rootIpFamilyInventoryKey}EditableAssetIds`, userId, ...assetIds];
