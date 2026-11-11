import type { FunctionComponent } from 'react';
import React, { useRef } from 'react';
import type { ThumbnailTypes, ReturnPolicy } from '@rbx/thumbnails';
import { Thumbnail2d } from '@rbx/thumbnails';
import { BundleModerationStatus } from '@modules/clients/itemconfiguration';
import { Item } from '@modules/miscellaneous/common';
import type { LookThumbnailStatus } from '../../look/hooks/useLookThumbnailQuery';
import useLookThumbnailQuery from '../../look/hooks/useLookThumbnailQuery';
import useItemThumbnailStyles from './ItemThumbnail.styles';
import ModeratedThumbnail from './ModeratedThumbnail';

export interface ItemThumbnailProps {
  containerClass: string;
  moderatedContainerClass: string;
  bundleModerationStatus: BundleModerationStatus | undefined;
  isUpdating?: boolean;
  type: ThumbnailTypes;
  targetId: number;
  returnPolicy: ReturnPolicy;
  alt: string;
  isPendingNewTarget: boolean;
  itemType?: Item;
}

const lookModerationStatusByThumbnailStatus: Partial<
  Record<LookThumbnailStatus, BundleModerationStatus>
> = {
  inReview: BundleModerationStatus.NUMBER_1,
  blocked: BundleModerationStatus.NUMBER_2,
  unavailable: BundleModerationStatus.NUMBER_0,
};

// TODO(jonnywu): Move this logic into @rbx/thumbnails
const ItemThumbnail: FunctionComponent<React.PropsWithChildren<ItemThumbnailProps>> = ({
  containerClass,
  moderatedContainerClass,
  bundleModerationStatus,
  isUpdating,
  type,
  targetId,
  returnPolicy,
  alt,
  isPendingNewTarget,
  itemType,
}) => {
  const thumbnailRef = useRef<HTMLDivElement>(null);
  const {
    classes: { thumbnailWithBackground, thumbnailImage },
    cx,
  } = useItemThumbnailStyles();

  const showBundleModeratedThumbnail =
    bundleModerationStatus !== undefined &&
    bundleModerationStatus !== BundleModerationStatus.NUMBER_3;

  // UCP-1675: an in-flight avatar item update hides the live image behind the same
  // "review pending" placeholder used for moderation In Review (NUMBER_1). isUpdating is only
  // ever true for Approved assets, so it never overrides a real non-approved moderation status.
  const moderationStatusForThumbnail =
    !showBundleModeratedThumbnail && isUpdating === true
      ? BundleModerationStatus.NUMBER_1
      : bundleModerationStatus;

  const showModeratedThumbnail =
    moderationStatusForThumbnail !== undefined &&
    moderationStatusForThumbnail !== BundleModerationStatus.NUMBER_3;

  const isLook = itemType === Item.Look;

  const lookThumbnail = useLookThumbnailQuery(targetId, isLook);

  if (showModeratedThumbnail) {
    return (
      <ModeratedThumbnail
        containerClass={moderatedContainerClass}
        bundleModerationStatus={moderationStatusForThumbnail}
        alt={alt}
      />
    );
  }

  if (isLook) {
    // TODO (@mryumae UCP-691): Add this logic to @rbx/thumbnails
    if (lookThumbnail.status === 'completed') {
      // thumbnailWithBackground must come first. cx lets the later class win,
      // and callers such as ItemCard pass position: absolute.
      return (
        <div ref={thumbnailRef} className={cx(thumbnailWithBackground, containerClass)}>
          <img src={lookThumbnail.imageUrl} alt={alt} className={thumbnailImage} />
        </div>
      );
    }

    const lookModerationStatus = lookModerationStatusByThumbnailStatus[lookThumbnail.status];
    if (lookModerationStatus !== undefined) {
      return (
        <ModeratedThumbnail
          containerClass={moderatedContainerClass}
          bundleModerationStatus={lookModerationStatus}
          alt={alt}
        />
      );
    }

    return <div ref={thumbnailRef} className={cx(thumbnailWithBackground, containerClass)} />;
  }

  return (
    <Thumbnail2d
      containerClass={containerClass}
      type={type}
      targetId={targetId}
      returnPolicy={returnPolicy}
      alt={alt}
      isPendingNewTarget={isPendingNewTarget}
      includeBackground
    />
  );
};

export default ItemThumbnail;
