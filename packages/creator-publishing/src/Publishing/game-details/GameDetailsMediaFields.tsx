import React, { type FunctionComponent } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import { MaxGameThumbnails } from '../../queries/thumbnailQueries';
import EditableMedia from './EditableMedia';
import { ImageFormats, MaxImageSizeMb, type TMediaError } from './mediaUpload';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const PlaceThumbnailsNamespace = 'CreatorDashboard.PlaceThumbnails';

const IconAspectRatio = '1:1';
const ThumbnailAspectRatio = '16:9';

type TGameDetailsMediaFieldsProps = {
  iconUrl?: string;
  thumbnailUrl?: string;
  onEditIcon: (file: File) => void;
  onEditThumbnails: (file: File) => void;
  mediaError?: TMediaError;
  isIconMediaPending: boolean;
  isThumbnailMediaPending: boolean;
  showIcon?: boolean;
  showThumbnail?: boolean;
};

const GameDetailsMediaFields: FunctionComponent<TGameDetailsMediaFieldsProps> = ({
  iconUrl,
  thumbnailUrl,
  onEditIcon,
  onEditThumbnails,
  mediaError,
  isIconMediaPending,
  isThumbnailMediaPending,
  showIcon = true,
  showThumbnail = true,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const imageFormatLine = translate('Label.ImageFormatSpec', { formats: ImageFormats });
  const imageSizeLine = translate('Label.ImageSizeSpec', { maxSize: MaxImageSizeMb.toString() });
  const iconRatioLine = translate('Label.ImageRatioSpec', { ratio: IconAspectRatio });
  const thumbnailRatioLine = translate('Label.ImageRatioSpec', { ratio: ThumbnailAspectRatio });

  return (
    <>
      <div className='flex gap-medium'>
        {showIcon && (
          <EditableMedia
            imageUrl={iconUrl}
            fitIconAspectRatio
            label={translate('Label.AddIcon')}
            infoTooltipTitle={
              <div className='flex flex-col'>
                <span>{imageFormatLine}</span>
                <span>{imageSizeLine}</span>
                <span>{iconRatioLine}</span>
              </div>
            }
            infoTooltipAriaLabel={`${imageFormatLine} ${imageSizeLine} ${iconRatioLine}`}
            onUpload={onEditIcon}
            isDisabled={isIconMediaPending}
          />
        )}
        {showThumbnail && (
          <EditableMedia
            imageUrl={thumbnailUrl}
            label={translate('Label.AddThumbnail')}
            infoTooltipTitle={
              <div className='flex flex-col'>
                <span>{imageFormatLine}</span>
                <span>{imageSizeLine}</span>
                <span>{thumbnailRatioLine}</span>
              </div>
            }
            infoTooltipAriaLabel={`${imageFormatLine} ${imageSizeLine} ${thumbnailRatioLine}`}
            onUpload={onEditThumbnails}
            isDisabled={isThumbnailMediaPending}
          />
        )}
      </div>
      {mediaError !== undefined && (
        <div className='padding-top-medium'>
          <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
            {mediaError === 'invalidType' ? (
              <Translate
                namespace={PublishingNamespace}
                translationKey='Label.ImageFormatSpec'
                args={{ formats: ImageFormats }}
              />
            ) : mediaError === 'tooLarge' ? (
              <Translate
                namespace={PublishingNamespace}
                translationKey='Label.ImageSizeSpec'
                args={{ maxSize: MaxImageSizeMb.toString() }}
              />
            ) : mediaError === 'tooManyThumbnails' ? (
              <Translate
                namespace={PlaceThumbnailsNamespace}
                translationKey='Description.MaxThumbnailsReached'
                args={{ limit: MaxGameThumbnails.toString() }}
              />
            ) : (
              translate('Error.Unexpected')
            )}
          </Alert>
        </div>
      )}
    </>
  );
};

export default GameDetailsMediaFields;
