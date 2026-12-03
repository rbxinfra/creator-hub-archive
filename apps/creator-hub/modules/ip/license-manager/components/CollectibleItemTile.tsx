import type { FunctionComponent, MouseEventHandler, ReactNode } from 'react';
import { Icon, Link, VisuallyHidden, clsx } from '@rbx/foundation-ui';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import {
  AssetThumbnailSize,
  BundleThumbnailSize,
  ReturnPolicy,
  Thumbnail2d,
  ThumbnailTypes,
} from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CreatorName from './CreatorName';

export type CollectibleItemTileType = 'asset' | 'bundle';
export type CollectibleItemLimitedType = 'limited' | 'limitedUnique';
export type CollectibleItemTileInteractionVariant = 'default' | 'selectionOnHover';
export type CollectibleItemTileMetadataTextSize = 'medium' | 'large';

interface CollectibleItemLimitedLabelProps {
  limitedType: CollectibleItemLimitedType;
  className?: string;
}

export const CollectibleItemLimitedLabel: FunctionComponent<CollectibleItemLimitedLabelProps> = ({
  limitedType,
  className,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const limitedLabel = tPendingTranslation(
    'Limited',
    'Label indicating that an avatar marketplace item has a limited supply.',
    translationKey('Label.Limited', TranslationNamespace.AgreementsManager),
  );
  const limitedUniqueLabel = tPendingTranslation(
    'Limited Unique',
    'Label indicating that an avatar marketplace item has a limited supply and unique serial numbers.',
    translationKey('Label.LimitedUnique', TranslationNamespace.AgreementsManager),
  );

  return (
    <span
      className={clsx(
        'absolute bottom-[var(--size-50)] left-[var(--size-50)] inline-block width-[123px] height-[18px] [background-repeat:no-repeat] [background-size:123px_450px]',
        limitedType === 'limited'
          ? '[background-position:0_-54px]'
          : '[background-position:0_-126px]',
        className,
      )}
      style={{
        backgroundImage: `url(${process.env.assetPathPrefix}/limiteds/itemlabel_10182018.svg)`,
      }}>
      <VisuallyHidden>
        {limitedType === 'limited' ? limitedLabel : limitedUniqueLabel}
      </VisuallyHidden>
    </span>
  );
};

export interface CollectibleItemTileProps {
  thumbnailTargetId: number;
  itemType: CollectibleItemTileType;
  name: string;
  thumbnailAlt?: string;
  thumbnailOverlay?: ReactNode;
  nameHref?: string;
  creatorDisplayName?: string;
  creatorHasVerifiedBadge?: boolean;
  creatorHref?: string;
  price?: number | null;
  showPrice?: boolean;
  limitedType?: CollectibleItemLimitedType;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  isSelected?: boolean;
  interactionVariant?: CollectibleItemTileInteractionVariant;
  metadataTextSize?: CollectibleItemTileMetadataTextSize;
  className?: string;
}

const INTERACTIVE_TILE_CLASS =
  'group/collectible-tile block min-width-0 width-full content-emphasis text-align-x-left padding-small margin-none stroke-none radius-medium cursor-pointer transition-colors !bg-[transparent] hover:!bg-shift-100 focus-visible:outline-focus';
export const CollectibleItemTile: FunctionComponent<CollectibleItemTileProps> = ({
  thumbnailTargetId,
  itemType,
  name,
  thumbnailAlt = name,
  thumbnailOverlay,
  nameHref,
  creatorDisplayName,
  creatorHasVerifiedBadge,
  creatorHref,
  price,
  showPrice = true,
  limitedType,
  href,
  onClick,
  isSelected = false,
  interactionVariant = 'default',
  metadataTextSize = 'medium',
  className,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { translate: translateCreations } = useTranslationWithNamespace(
    TranslationNamespace.Creations,
  );
  const isBundle = itemType === 'bundle';
  const usesSelectionHover = interactionVariant === 'selectionOnHover';
  const metadataTextClassName =
    metadataTextSize === 'large' ? 'text-body-large' : 'text-body-medium';
  const creatorLabel = creatorDisplayName
    ? tPendingTranslation(
        'By {creatorName}',
        'Creator attribution shown below a collectible item name.',
        translationKey('Description.ByCreator', TranslationNamespace.AgreementsManager),
        { creatorName: creatorDisplayName },
      )
    : undefined;
  let priceContent: ReactNode;
  if (price == null) {
    priceContent = (
      <span className='inline-flex items-center gap-xxsmall'>
        <Icon name='icon-filled-robux' size='XSmall' aria-hidden />
        <span>{translate('Label.Unknown')}</span>
      </span>
    );
  } else if (price === 0) {
    priceContent = translateCreations('Label.Free');
  } else {
    priceContent = (
      <span className='inline-flex items-center gap-xxsmall'>
        <Icon name='icon-filled-robux' size='XSmall' aria-hidden />
        <span>{String(price)}</span>
      </span>
    );
  }

  const content = (
    <div className='flex flex-col gap-xsmall min-width-0 width-full'>
      <div
        className={clsx(
          'relative width-full aspect-1-1 clip radius-medium bg-shift-100 transition-colors',
          usesSelectionHover && 'group-hover/collectible-tile:bg-shift-200',
        )}>
        <Thumbnail2d
          alt={thumbnailAlt}
          targetId={thumbnailTargetId}
          containerClass='absolute inset-[0] width-full height-full'
          imgClassName={clsx(
            'width-full height-full [object-fit:contain]',
            !usesSelectionHover &&
              'transition-transform group-hover/collectible-tile:[transform:scale(1.05)]',
          )}
          type={isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail}
          size={isBundle ? BundleThumbnailSize._420x420 : AssetThumbnailSize._420x420}
          skeletonVariant='square'
          returnPolicy={ReturnPolicy.PlaceHolder}
        />
        {limitedType != null && <CollectibleItemLimitedLabel limitedType={limitedType} />}
        {thumbnailOverlay != null && <span className='[display:contents]'>{thumbnailOverlay}</span>}
      </div>
      <div className='flex flex-col gap-xxsmall min-width-0'>
        {nameHref != null ? (
          <Link
            className='text-title-large content-emphasis clip [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:1]'
            href={nameHref}
            target='_blank'
            rel='noopener noreferrer'
            title={name}
            isExternal={false}
            underline='none'>
            {name}
          </Link>
        ) : (
          <span
            className='text-title-large content-emphasis clip [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:1]'
            title={name}>
            {name}
          </span>
        )}
        {creatorLabel != null &&
          (creatorHref != null ? (
            <Link
              className='min-width-0 max-width-full'
              href={creatorHref}
              target='_blank'
              rel='noopener noreferrer'
              isExternal={false}
              underline='none'>
              <CreatorName
                creatorName={creatorLabel}
                hasVerifiedBadge={creatorHasVerifiedBadge}
                textClassName={clsx(
                  metadataTextClassName,
                  'content-muted text-no-wrap text-truncate-end',
                )}
              />
            </Link>
          ) : (
            <CreatorName
              creatorName={creatorLabel}
              hasVerifiedBadge={creatorHasVerifiedBadge}
              textClassName={clsx(
                metadataTextClassName,
                'content-muted text-no-wrap text-truncate-end',
              )}
            />
          ))}
        {showPrice && (
          <span className={clsx(metadataTextClassName, 'content-default')}>{priceContent}</span>
        )}
      </div>
    </div>
  );

  if (href != null) {
    return (
      <Link
        className={clsx(
          'block min-width-0 width-full content-emphasis [text-decoration:none] hover:![opacity:1] hover:[text-decoration:none]',
          usesSelectionHover && INTERACTIVE_TILE_CLASS,
          className,
        )}
        href={href}
        target='_blank'
        rel='noopener noreferrer'
        aria-current={isSelected ? true : undefined}
        data-ip-table-row-activatable
        isExternal={false}
        underline='none'
        onClick={onClick}>
        {content}
      </Link>
    );
  }

  if (onClick != null) {
    return (
      // oxlint-disable-next-line react/forbid-elements -- Foundation Button imposes fixed control dimensions that break the responsive card layout.
      <button
        type='button'
        aria-pressed={isSelected}
        data-ip-table-row-activatable
        className={clsx(usesSelectionHover && INTERACTIVE_TILE_CLASS, className)}
        onClick={onClick}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
};

export default CollectibleItemTile;
