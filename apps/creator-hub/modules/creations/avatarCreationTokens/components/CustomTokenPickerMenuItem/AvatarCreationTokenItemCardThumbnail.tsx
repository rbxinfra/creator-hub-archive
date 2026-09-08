import type { FC } from 'react';
import React, { useMemo } from 'react';
import type { Thumbnail2d } from '@rbx/thumbnails';
import type { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../../avatarItem/constants/avatarItemConstants';
import type CreationData from '../../../common/interfaces/CreationData';
import { translateBundleInfoTypeToBundleType } from '../../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import { getAvatarCreationTokenIconPath } from '../../utils/getAvatarCreationTokenIconPath';

type AvatarCreationTokenItemCardThumbnailProps = {
  avatarCreationTokenItem: CreationData;
} & React.ComponentProps<typeof Thumbnail2d>;

const AvatarCreationTokenItemCardThumbnail: FC<
  React.PropsWithChildren<AvatarCreationTokenItemCardThumbnailProps>
> = ({ avatarCreationTokenItem }) => {
  const tokenIcon = useMemo(() => {
    // Determine the token type from the item data
    let tokenType: Asset | BundleType | undefined;

    if (avatarCreationTokenItem.assetType) {
      tokenType = avatarCreationTokenItem.assetType;
    } else if (avatarCreationTokenItem.bundleType !== undefined) {
      // Convert the API bundle type to our local BundleType enum
      tokenType = translateBundleInfoTypeToBundleType(avatarCreationTokenItem.bundleType);
    }

    return getAvatarCreationTokenIconPath(tokenType);
  }, [avatarCreationTokenItem.assetType, avatarCreationTokenItem.bundleType]);

  return (
    <div className='width-full relative'>
      <div className='flex items-center justify-center clip aspect-16-9 [border-radius:12px] bg-shift-300'>
        <img
          src={tokenIcon}
          alt='Avatar Creation Token Thumbnail'
          className='width-full [height:50%]'
        />
      </div>
    </div>
  );
};

export default AvatarCreationTokenItemCardThumbnail;
