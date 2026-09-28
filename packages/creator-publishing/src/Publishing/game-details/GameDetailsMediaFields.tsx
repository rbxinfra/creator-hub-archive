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
  iconCreatorHubUrl?: string;
  thumbnailCreatorHubUrl?: string;
  useInAppRouting: boolean;
  onEditIcon: (file: File) => void;
  onEditThumbnails: (file: File) => void;
  onRevertIcon: VoidFunction;
  onRevertThumbnails: VoidFunction;
  isIconRevertDisabled?: boolean;
  isThumbnailRevertDisabled?: boolean;
  mediaError?: TMediaError;
  isIconMediaPending: boolean;
  isThumbnailMediaPending: boolean;
};

const GameDetailsMediaFields: FunctionComponent<TGameDetailsMediaFieldsProps> = ({
  iconUrl,
  thumbnailUrl,
  iconCreatorHubUrl,
  thumbnailCreatorHubUrl,
  useInAppRouting,
  onEditIcon,
  onEditThumbnails,
  onRevertIcon,
  onRevertThumbnails,
  isIconRevertDisabled = false,
  isThumbnailRevertDisabled = false,
  mediaError,
  isIconMediaPending,
  isThumbnailMediaPending,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const imageFormatLine = translate('Label.ImageFormatSpec', { formats: ImageFormats });
  const imageSizeLine = translate('Label.ImageSizeSpec', { maxSize: MaxImageSizeMb.toString() });
  const iconRatioLine = translate('Label.ImageRatioSpec', { ratio: IconAspectRatio });
  const thumbnailRatioLine = translate('Label.ImageRatioSpec', { ratio: ThumbnailAspectRatio });

  return (
    <>
      <div className='flex gap-medium'>
        <EditableMedia
          imageUrl={iconUrl}
          fitIconAspectRatio
          label={translate('Label.Icon')}
          menuLabel={translate('Label.IconMenu')}
          infoLabel={translate('Label.IconInfo')}
          infoTooltipTitle={
            <div className='flex flex-col'>
              <span>{imageFormatLine}</span>
              <span>{imageSizeLine}</span>
              <span>{iconRatioLine}</span>
            </div>
          }
          infoTooltipAriaLabel={`${imageFormatLine} ${imageSizeLine} ${iconRatioLine}`}
          creatorHubUrl={iconCreatorHubUrl}
          useInAppRouting={useInAppRouting}
          onUpload={onEditIcon}
          onRevertToDefault={onRevertIcon}
          isMenuDisabled={isIconMediaPending}
          isRevertDisabled={isIconRevertDisabled}
          className='width-[150px] shrink-0 [.studio-webview_&]:width-[110px]'
        />
        <EditableMedia
          imageUrl={thumbnailUrl}
          label={translate('Label.Thumbnail')}
          menuLabel={translate('Label.ThumbnailMenu')}
          infoLabel={translate('Label.ThumbnailInfo')}
          infoTooltipTitle={
            <div className='flex flex-col'>
              <span>{imageFormatLine}</span>
              <span>{imageSizeLine}</span>
              <span>{thumbnailRatioLine}</span>
            </div>
          }
          infoTooltipAriaLabel={`${imageFormatLine} ${imageSizeLine} ${thumbnailRatioLine}`}
          creatorHubUrl={thumbnailCreatorHubUrl}
          useInAppRouting={useInAppRouting}
          onUpload={onEditThumbnails}
          onRevertToDefault={onRevertThumbnails}
          isMenuDisabled={isThumbnailMediaPending}
          isRevertDisabled={isThumbnailRevertDisabled}
          className='width-[267px] shrink-0 [.studio-webview_&]:width-[196px]'
        />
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
