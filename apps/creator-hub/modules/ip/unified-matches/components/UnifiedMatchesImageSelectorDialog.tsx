import { useCallback, useState, type MouseEvent } from 'react';
import type { IPContent } from '@rbx/client-rights/v1';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  clsx,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import UnifiedMatchesSearchState from './UnifiedMatchesSearchState';

interface UnifiedMatchesImageSelectorDialogProps {
  isOpen: boolean;
  images: readonly IPContent[];
  ipFamilyName: string;
  onOpenChange: (open: boolean) => void;
  onSelect: (image: IPContent) => void;
}

const UnifiedMatchesImageSelectorDialog = ({
  isOpen,
  images,
  ipFamilyName,
  onOpenChange,
  onSelect,
}: UnifiedMatchesImageSelectorDialogProps) => {
  const { translate } = useTranslation();
  const [selectedImage, setSelectedImage] = useState<IPContent>();

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        setSelectedImage(undefined);
      }
      onOpenChange(open);
    },
    [onOpenChange],
  );
  const handleSelect = useCallback(() => {
    if (selectedImage) {
      onSelect(selectedImage);
      handleOpenChange(false);
    }
  }, [handleOpenChange, onSelect, selectedImage]);
  const handleImageClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      setSelectedImage(images.find((image) => image.id === event.currentTarget.dataset.imageId));
    },
    [images],
  );
  const handleCancel = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);
  const title = translate('Heading.SelectImageFromIpFamily', { family: ipFamilyName });

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent className='width-[min(480px,calc(100vw_-_32px))] max-width-[480px]'>
        <DialogBody className='flex max-height-[560px] flex-col gap-large'>
          <DialogTitle className='margin-none padding-right-xlarge text-heading-medium'>
            {title}
          </DialogTitle>
          <div className='min-height-0 scroll-y'>
            {images.length === 0 ? (
              <UnifiedMatchesSearchState
                title={translate('Heading.NoImagesAvailable')}
                description={translate('Description.UpdateIPLibrary')}
              />
            ) : (
              <div className='grid gap-medium [grid-template-columns:repeat(2,minmax(0,1fr))] small:[grid-template-columns:repeat(3,minmax(0,1fr))]'>
                {images.map((image) => {
                  const isSelected = selectedImage?.id === image.id;
                  return (
                    // oxlint-disable-next-line react/forbid-elements -- Foundation Button dimensions do not support square image tiles.
                    <button
                      key={image.id}
                      type='button'
                      data-image-id={image.id}
                      aria-pressed={isSelected}
                      aria-label={translate('Label.IpContentThumbnail')}
                      className={clsx(
                        'relative aspect-1-1 width-full clip radius-medium stroke-standard stroke-default padding-none cursor-pointer bg-shift-100 focus-visible:outline-focus',
                        isSelected && 'stroke-system-emphasis',
                      )}
                      onClick={handleImageClick}>
                      <Thumbnail2d
                        targetId={Number(image.contentValue) || 0}
                        type={ThumbnailTypes.assetThumbnail}
                        alt=''
                        returnPolicy={ReturnPolicy.PlaceHolder}
                        skeletonVariant='square'
                        containerClass='absolute inset-[0] width-full height-full'
                        imgClassName='width-full height-full [object-fit:cover]'
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </DialogBody>
        <DialogFooter className='flex flex-col gap-small small:flex-row'>
          <Button
            type='button'
            variant='Emphasis'
            size='Medium'
            className='fill small:basis-0'
            isDisabled={!selectedImage}
            onClick={handleSelect}>
            {translate('Action.Continue')}
          </Button>
          <Button
            type='button'
            variant='Standard'
            size='Medium'
            className='fill small:basis-0'
            onClick={handleCancel}>
            {translate('Label.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UnifiedMatchesImageSelectorDialog;
