import { AssetThumbnailSize, BundleThumbnailSize, ThumbnailTypes } from '@rbx/thumbnails';
import {
  type UnifiedMatchesSelectionItem,
  UnifiedMatchesSelectionThumbnailType,
} from '../selection/types';

const getUnifiedMatchesSelectionThumbnailProps = (selection: UnifiedMatchesSelectionItem) => {
  switch (selection.thumbnailType) {
    case UnifiedMatchesSelectionThumbnailType.Bundle:
      return {
        type: ThumbnailTypes.bundleThumbnail,
        size: BundleThumbnailSize._150x150,
      };
    case UnifiedMatchesSelectionThumbnailType.GameIcon:
      return {
        type: ThumbnailTypes.gameIcon,
        size: AssetThumbnailSize._50x50,
      };
    case UnifiedMatchesSelectionThumbnailType.Asset:
    case undefined:
    default:
      return {
        type: ThumbnailTypes.assetThumbnail,
        size: AssetThumbnailSize._150x150,
      };
  }
};

export default getUnifiedMatchesSelectionThumbnailProps;
