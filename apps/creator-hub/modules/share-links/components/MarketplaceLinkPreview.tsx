import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import { AssetThumbnailSize, BundleThumbnailSize, ThumbnailTypes } from '@rbx/thumbnails';
import type { CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import type { Asset } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import getShareLinkItemTypeLabel from '../utils/getShareLinkItemTypeLabel';
import { LinkPreviewPresenter } from './LinkPreview';

type TMarketplaceLinkPreviewProps = {
  targetType: CreatorLinkTargetType;
  targetId: string;
  name?: string;
  assetType?: Asset;
};

const MarketplaceLinkPreview: FunctionComponent<TMarketplaceLinkPreviewProps> = ({
  targetType,
  targetId,
  name,
  assetType,
}) => {
  const { translateWithNamespace } = useTranslation();
  const isBundle = targetType === 'bundle';
  const assetTypeLabel = getShareLinkItemTypeLabel(targetType, assetType);

  return (
    <LinkPreviewPresenter
      targetId={Number(targetId)}
      thumbnailType={isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail}
      // eslint-disable-next-line no-underscore-dangle -- Swagger generated enum has underscore
      thumbnailSize={isBundle ? BundleThumbnailSize._420x420 : AssetThumbnailSize._420x420}
      isSquareThumbnail
      name={name}
      description={
        name === undefined || assetTypeLabel === undefined
          ? undefined
          : translateWithNamespace(TranslationNamespace.ItemModel, 'Label.MetaDescriptionCatalog', {
              assetName: name,
              assetTypeLabel,
            })
      }
    />
  );
};

export default MarketplaceLinkPreview;
