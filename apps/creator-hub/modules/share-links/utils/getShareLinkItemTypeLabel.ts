import type { CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import { Asset } from '@modules/miscellaneous/common';

/** Matches sharelinks-web-subsite's {assetTypeLabel} for Feature.ItemModel Label.MetaDescriptionCatalog. */
const getShareLinkItemTypeLabel = (
  targetType: CreatorLinkTargetType,
  assetType: Asset | undefined,
): string | undefined => {
  if (targetType !== 'asset') {
    return targetType;
  }
  if (assetType === undefined) {
    return undefined;
  }
  if (assetType === Asset.MeshPart) {
    return 'mesh';
  }
  return `${assetType.charAt(0)}${assetType.slice(1).replaceAll(/([A-Z])/g, ' $1')}`.toLowerCase();
};

export default getShareLinkItemTypeLabel;
