import type { FC } from 'react';
import type React from 'react';
import { Icon } from '@rbx/foundation-ui';
import type { Thumbnail2d } from '@rbx/thumbnails';
import type { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../../avatarItem/constants/avatarItemConstants';
import type CreationData from '../../../common/interfaces/CreationData';
import {
  GENERIC_AVATAR_ITEM_ICON,
  getItemTypeIcon,
} from '../../../unifiedFeeSystem/helper/itemTypeIcons';
import { translateBundleInfoTypeToBundleType } from '../../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';

type AvatarCreationTokenItemCardThumbnailProps = {
  avatarCreationTokenItem: CreationData;
} & React.ComponentProps<typeof Thumbnail2d>;

const AvatarCreationTokenItemCardThumbnail: FC<
  React.PropsWithChildren<AvatarCreationTokenItemCardThumbnailProps>
> = ({ avatarCreationTokenItem }) => {
  let tokenType: Asset | BundleType | undefined;
  if (avatarCreationTokenItem.assetType) {
    tokenType = avatarCreationTokenItem.assetType;
  } else if (avatarCreationTokenItem.bundleType !== undefined) {
    tokenType = translateBundleInfoTypeToBundleType(avatarCreationTokenItem.bundleType);
  }
  const tokenIcon =
    (tokenType === undefined ? undefined : getItemTypeIcon(tokenType)) ?? GENERIC_AVATAR_ITEM_ICON;

  return (
    <div className='width-full relative'>
      <div className='flex items-center justify-center clip aspect-16-9 [border-radius:12px] bg-shift-300'>
        <Icon name={tokenIcon} size='XXLarge' className='content-default' />
      </div>
    </div>
  );
};

export default AvatarCreationTokenItemCardThumbnail;
