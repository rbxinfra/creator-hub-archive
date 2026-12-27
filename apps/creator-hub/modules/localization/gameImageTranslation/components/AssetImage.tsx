import type { FunctionComponent } from 'react';
import React from 'react';
import type { TTranslationKey } from '@rbx/intl';
import { useTranslation, withTranslation } from '@rbx/intl';
import type { ThumbnailData } from '@rbx/thumbnails';
import { ThumbnailResponseState } from '@rbx/thumbnails';
import { BrokenImageOutlinedIcon, HourglassEmptyIcon, NotInterestedIcon, Skeleton } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useAssetImageUrl from '../hooks/useAssetImageUrl';
import useAssetThumbnailState from '../hooks/useAssetThumbnailState';

export interface AssetImageProps {
  /** Image asset id to resolve and render. When null or not a finite id (e.g. NaN), nothing is rendered. */
  assetId: number | null;
  alt?: string;
  className?: string;
  /** Show the status label (e.g. "In Review") under the status icon when the image can't be shown. */
  isStatusTextShown?: boolean;
}

interface ThumbnailStatus {
  Icon: typeof HourglassEmptyIcon;
  labelKey: TTranslationKey<typeof TranslationNamespace.GameImageTranslation>;
}

/** Mirrors the asset Configure page's status placeholders (see useThumbnailImage). */
function getThumbnailStatus(state: ThumbnailData['state']): ThumbnailStatus | null {
  switch (state) {
    case ThumbnailResponseState.InReview:
      return {
        Icon: HourglassEmptyIcon,
        labelKey: 'Label.InReview',
      };
    case ThumbnailResponseState.Blocked:
      return {
        Icon: NotInterestedIcon,
        labelKey: 'Label.Moderated',
      };
    case ThumbnailResponseState.Error:
    case ThumbnailResponseState.TemporarilyUnavailable:
      return {
        Icon: BrokenImageOutlinedIcon,
        labelKey: 'Label.Unavailable',
      };
    case ThumbnailResponseState.Completed:
    case ThumbnailResponseState.Pending:
    case undefined:
    default:
      return null;
  }
}

/**
 * Resolves an image asset id to a CDN URL and renders it, showing a skeleton while loading. When
 * assetdelivery can't serve the image (e.g. it's still in moderation), falls back to the thumbnails
 * API and renders the same state as the asset Configure page: the thumbnail when completed, a status
 * icon (and optional label) for in review / moderated / unavailable, and an empty box while pending.
 */
const AssetImage: FunctionComponent<AssetImageProps> = ({
  assetId,
  alt = '',
  className,
  isStatusTextShown = false,
}) => {
  const { translateWithNamespace } = useTranslation();
  const { url, isLoading, isError } = useAssetImageUrl(assetId);
  const { thumbnail, isLoading: isThumbnailLoading } = useAssetThumbnailState(assetId, isError);

  if (assetId == null || !Number.isFinite(assetId)) {
    return null;
  }
  if (isLoading || isThumbnailLoading) {
    return <Skeleton className={className} variant='rectangular' />;
  }
  if (!isError && url) {
    return <img alt={alt} className={className} loading='lazy' src={url} />;
  }
  if (thumbnail?.state === ThumbnailResponseState.Completed && thumbnail.imageUrl) {
    return <img alt={alt} className={className} loading='lazy' src={thumbnail.imageUrl} />;
  }
  const status = getThumbnailStatus(thumbnail?.state);
  if (status == null) {
    // Empty box so the layout keeps its size (e.g. list row height) while the thumbnail is pending.
    return <div aria-hidden className={className} />;
  }
  return (
    <div
      className={`flex flex-col items-center justify-center gap-xsmall content-muted ${className ?? ''}`}>
      <status.Icon color='secondary' fontSize='large' />
      {isStatusTextShown && (
        <span className='text-body-medium text-no-wrap text-align-x-center'>
          {translateWithNamespace(TranslationNamespace.GameImageTranslation, status.labelKey)}
        </span>
      )}
    </div>
  );
};

export default withTranslation(AssetImage, [TranslationNamespace.GameImageTranslation]);
