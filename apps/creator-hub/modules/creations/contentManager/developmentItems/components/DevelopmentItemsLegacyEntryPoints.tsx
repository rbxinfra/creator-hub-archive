import type { FunctionComponent, ReactNode } from 'react';
import { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import CreationsGridEmptyState from '../../../common/components/CreationsGridEmptyState/CreationsGridEmptyState';
import OpenStudioButton from '../../../developerItem/common/list/openStudioButton/OpenStudioButton';
import { getLegacyDevelopmentItemsAssetType } from '../developmentItemsInventoryUtils';
import DevelopmentItemsPrimitiveNavigation from './DevelopmentItemsPrimitiveNavigation';

export type DevelopmentItemsLegacyEntryPointsProps = {
  assetType: CreatorInventoryAssetType;
  hasItems: boolean;
};

const getEmptyStateAction = (assetType: CreatorInventoryAssetType): ReactNode => {
  switch (assetType) {
    case CreatorInventoryAssetType.Animation:
    case CreatorInventoryAssetType.MeshPart:
    case CreatorInventoryAssetType.Model:
    case CreatorInventoryAssetType.Plugin:
    case CreatorInventoryAssetType.TextDocument:
    case CreatorInventoryAssetType.Voice:
      return <OpenStudioButton />;
    case CreatorInventoryAssetType.Image:
      return <DevelopmentItemsPrimitiveNavigation assetType={CreatorInventoryAssetType.Image} />;
    case CreatorInventoryAssetType.Mesh:
      return <DevelopmentItemsPrimitiveNavigation assetType={CreatorInventoryAssetType.Mesh} />;
    case CreatorInventoryAssetType.Audio:
    case CreatorInventoryAssetType.Decal:
    case CreatorInventoryAssetType.Video:
      return undefined;
  }

  return undefined;
};

const DevelopmentItemsLegacyEntryPoints: FunctionComponent<
  DevelopmentItemsLegacyEntryPointsProps
> = ({ assetType, hasItems }) => {
  if (!hasItems) {
    const isReplacedByBulkUpload =
      assetType === CreatorInventoryAssetType.Audio ||
      assetType === CreatorInventoryAssetType.Decal ||
      assetType === CreatorInventoryAssetType.Video;
    return (
      <CreationsGridEmptyState
        assetType={getLegacyDevelopmentItemsAssetType(assetType)}
        hideAssetCreationEntryway={isReplacedByBulkUpload}>
        {getEmptyStateAction(assetType)}
      </CreationsGridEmptyState>
    );
  }

  if (assetType === CreatorInventoryAssetType.Mesh) {
    return (
      <DevelopmentItemsPrimitiveNavigation
        assetType={CreatorInventoryAssetType.Mesh}
        showDescription
      />
    );
  }

  return null;
};

export default DevelopmentItemsLegacyEntryPoints;
