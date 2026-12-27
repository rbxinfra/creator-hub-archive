import { RobloxItemConfigurationApiAssetDetailsAssetTypeEnum as AssetTypeId } from '@rbx/client-itemconfiguration/v1';
import { mapAssetTypeToString } from '@modules/creations/unifiedFeeSystem/helper/UnifiedFeeSystemConstants';
import { Asset } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

const getAssetTypeFromId = (assetTypeId: number | undefined): Asset | undefined => {
  if (assetTypeId === undefined || !isValidEnumValue(AssetTypeId, assetTypeId)) {
    return undefined;
  }
  const assetType = mapAssetTypeToString(assetTypeId);
  return isValidEnumValue(Asset, assetType) ? assetType : undefined;
};

export default getAssetTypeFromId;
