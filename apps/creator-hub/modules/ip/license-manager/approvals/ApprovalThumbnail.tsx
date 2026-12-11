import { useCallback, useState } from 'react';
import {
  Button,
  Icon,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from '@rbx/foundation-ui';
import {
  AssetThumbnailSize,
  BundleThumbnailSize,
  Thumbnail2d,
  ThumbnailResponseState,
  ThumbnailTypes,
} from '@rbx/thumbnails';
import type { ApprovalArtwork } from './iphApprovals';
import styles from './IphApprovalsContainer.module.css';

const ApprovalThumbnail = ({
  artwork,
  large = false,
  fullWidth = false,
  isLicense = false,
  alt = '',
  className = '',
  onLoadThumbnailStatus,
}: {
  artwork?: ApprovalArtwork;
  large?: boolean;
  fullWidth?: boolean;
  isLicense?: boolean;
  alt?: string;
  className?: string;
  onLoadThumbnailStatus?: (status: ThumbnailResponseState) => void;
}) => {
  const artworkClassName = fullWidth
    ? `block width-full radius-small clip ${className}`
    : `${styles.artwork} ${isLicense ? styles.licenseArtwork : ''} ${
        large ? styles.artworkLarge : ''
      } ${className}`;
  const isBundle = artwork?.kind === 'Bundle';
  const highResolution = large || fullWidth;
  const itemAssetSize = highResolution ? AssetThumbnailSize._420x420 : AssetThumbnailSize._150x150;
  const assetSize = isLicense ? AssetThumbnailSize._256x144 : itemAssetSize;
  const bundleSize = highResolution ? BundleThumbnailSize._420x420 : BundleThumbnailSize._150x150;

  // Let the full-width image size itself instead of using Thumbnail2d's padded square.
  return (
    <span className={artworkClassName} aria-hidden={alt ? undefined : true}>
      {artwork ? (
        <Thumbnail2d
          targetId={artwork.id}
          type={isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail}
          size={isBundle ? bundleSize : assetSize}
          containerClass={fullWidth ? 'block !padding-none' : styles.artworkContent}
          imgClassName={
            fullWidth ? '!static block !height-[auto] [object-fit:contain]' : styles.artworkImage
          }
          alt={alt}
          onLoadThumbnailStatus={onLoadThumbnailStatus}
        />
      ) : (
        <span
          className={`${styles.artworkContent} ${styles.artworkPlaceholder} bg-shift-200 content-muted`}>
          <Icon name={isLicense ? 'icon-regular-circle-star' : 'icon-regular-image'} size='Small' />
        </span>
      )}
    </span>
  );
};

export const ApprovalReviewArtwork = ({ artwork }: { artwork: ApprovalArtwork }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const onLoad = useCallback((status: ThumbnailResponseState) => {
    setIsLoaded(status === ThumbnailResponseState.Completed);
  }, []);

  return (
    <div hidden={!isLoaded} className='width-full max-width-[420px] shrink-0 self-center'>
      <ApprovalThumbnail artwork={artwork} fullWidth onLoadThumbnailStatus={onLoad} />
    </div>
  );
};

export const ApprovalArtworkPreview = ({
  artwork,
  itemName,
  label,
  closeLabel,
}: {
  artwork?: ApprovalArtwork;
  itemName: string;
  label: string;
  closeLabel: string;
}) => {
  if (!artwork) {
    return <ApprovalThumbnail large />;
  }

  return (
    <SheetRoot>
      <div className='relative width-fit max-width-full'>
        <ApprovalThumbnail artwork={artwork} large />
        <SheetTrigger>
          <Button
            variant='Utility'
            aria-label={label}
            className='!absolute [inset:0] !height-full !width-full !padding-none !bg-none'>
            <span className='absolute [inset-block-end:var(--padding-small)] [inset-inline-end:var(--padding-small)] flex radius-small bg-action-over-media padding-xsmall content-action-over-media'>
              <Icon name='icon-regular-magnifying-glass-plus' size='Small' />
            </span>
          </Button>
        </SheetTrigger>
      </div>
      <SheetContent centerSheetSize='Large' closeLabel={closeLabel}>
        <SheetTitle>{label}</SheetTitle>
        <SheetDescription>
          <SheetBody className='flex justify-center padding-bottom-xlarge'>
            <ApprovalThumbnail
              artwork={artwork}
              large
              alt={itemName}
              className='!width-[min(420px,100%,65dvh)]'
            />
          </SheetBody>
        </SheetDescription>
      </SheetContent>
    </SheetRoot>
  );
};

export default ApprovalThumbnail;
