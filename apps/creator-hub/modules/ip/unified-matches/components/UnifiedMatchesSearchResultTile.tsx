import { useCallback } from 'react';
import type { SearchContent } from '@rbx/client-rights/v1';
import { SearchContentContentTypeEnum, SearchContentCreatorTypeEnum } from '@rbx/client-rights/v1';
import { Checkbox, Link, clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Item } from '@modules/miscellaneous/common';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getUrlForItemType } from '@modules/miscellaneous/urls';
import { getCreatorUrl } from '@modules/miscellaneous/urls/www';
import { SearchSource } from '../../rights/components/matches/SearchEnums';

interface UnifiedMatchesSearchResultTileProps {
  result: SearchContent;
  source: SearchSource;
  isSelected: boolean;
  onToggle: (result: SearchContent) => void;
}

const getContentHref = (result: SearchContent, source: SearchSource): string | undefined => {
  const contentId = Number(result.contentId);
  if (!contentId) {
    return undefined;
  }
  if (result.contentType === SearchContentContentTypeEnum.Bundle) {
    return getUrlForItemType(Item.Bundle, contentId) ?? undefined;
  }
  if (result.contentType !== SearchContentContentTypeEnum.Asset) {
    return undefined;
  }
  return (
    getUrlForItemType(
      source === SearchSource.Avatar ? Item.CatalogAsset : Item.LibraryAsset,
      contentId,
    ) ?? undefined
  );
};

const getCreatorHref = (result: SearchContent): string | undefined => {
  const creatorId = Number(result.creator?.id);
  if (!creatorId || !result.creator?.type) {
    return undefined;
  }
  const creatorType =
    result.creator.type === SearchContentCreatorTypeEnum.Group ? Creator.Group : Creator.User;
  return getCreatorUrl(creatorType, creatorId) ?? undefined;
};

const UnifiedMatchesSearchResultTile = ({
  result,
  source,
  isSelected,
  onToggle,
}: UnifiedMatchesSearchResultTileProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const contentHref = getContentHref(result, source);
  const creatorHref = getCreatorHref(result);
  const contentName = result.contentName ?? '';
  const selectLabel = tPendingTranslation(
    'Select {matchName}',
    'Accessible label for selecting a match for an action.',
    translationKey('Label.UnifiedMatches.SelectMatch', TranslationNamespace.AgreementsManager),
    { matchName: contentName },
  );
  const handleToggle = useCallback(() => onToggle(result), [onToggle, result]);
  const stopPropagation = useCallback((event: React.SyntheticEvent) => {
    event.stopPropagation();
  }, []);

  return (
    <article
      className={clsx(
        'relative flex height-full flex-col gap-xsmall radius-medium stroke-standard padding-small transition-colors',
        isSelected
          ? 'bg-shift-200 stroke-system-emphasis'
          : 'bg-shift-100 stroke-default hover:bg-shift-200',
      )}>
      <div className='relative aspect-1-1 width-full clip radius-medium bg-shift-200'>
        {/* oxlint-disable-next-line react/forbid-elements -- Foundation Button dimensions do not support a responsive image tile. */}
        <button
          type='button'
          className='absolute inset-[0] width-full height-full stroke-none padding-none cursor-pointer bg-[transparent] focus-visible:outline-focus'
          aria-label={selectLabel}
          aria-pressed={isSelected}
          onClick={handleToggle}>
          <Thumbnail2d
            targetId={Number(result.contentId) || 0}
            type={
              result.contentType === SearchContentContentTypeEnum.Bundle
                ? ThumbnailTypes.bundleThumbnail
                : ThumbnailTypes.assetThumbnail
            }
            alt=''
            returnPolicy={ReturnPolicy.PlaceHolder}
            skeletonVariant='square'
            containerClass='absolute inset-[0] width-full height-full'
            imgClassName='width-full height-full [object-fit:contain]'
          />
        </button>
        <Checkbox
          className='absolute top-[var(--size-100)] left-[var(--size-100)]'
          size='Medium'
          placement='Start'
          aria-label={selectLabel}
          tabIndex={-1}
          isChecked={isSelected}
          isDisabled={!result.contentId}
          onCheckedChange={handleToggle}
          onClick={stopPropagation}
          onKeyDown={stopPropagation}
        />
      </div>
      <div className='flex min-width-0 flex-col gap-xxsmall'>
        {contentHref ? (
          <Link
            className='text-title-large content-emphasis text-no-wrap text-truncate-end'
            href={contentHref}
            target='_blank'
            rel='noopener noreferrer'
            underline='none'>
            {contentName}
          </Link>
        ) : (
          <span className='text-title-large content-emphasis text-no-wrap text-truncate-end'>
            {contentName}
          </span>
        )}
        {result.creator?.displayName ? (
          creatorHref ? (
            <Link
              className='text-body-medium content-muted text-no-wrap text-truncate-end'
              href={creatorHref}
              target='_blank'
              rel='noopener noreferrer'
              underline='none'>
              {`@${result.creator.displayName}`}
            </Link>
          ) : (
            <span className='text-body-medium content-muted text-no-wrap text-truncate-end'>
              {`@${result.creator.displayName}`}
            </span>
          )
        ) : null}
      </div>
    </article>
  );
};

export default UnifiedMatchesSearchResultTile;
