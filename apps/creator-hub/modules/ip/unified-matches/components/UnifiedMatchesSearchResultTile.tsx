import { useCallback } from 'react';
import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import {
  SearchContentCreatorTypeEnum,
  UnifiedSearchContentContentTypeEnum,
} from '@rbx/client-rights/v1';
import { Checkbox, clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Item } from '@modules/miscellaneous/common';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getUrlForItemType } from '@modules/miscellaneous/urls';
import { getCreatorUrl } from '@modules/miscellaneous/urls/www';
import { CollectibleItemTile } from '../../license-manager/components/CollectibleItemTile';
import { SearchSource } from '../../rights/components/matches/SearchEnums';

interface UnifiedMatchesSearchResultTileProps {
  result: UnifiedSearchContent;
  source: SearchSource;
  isSelected: boolean;
  onToggle: (result: UnifiedSearchContent) => void;
}

const getContentHref = (result: UnifiedSearchContent, source: SearchSource): string | undefined => {
  const contentId = Number(result.contentId);
  if (!contentId) {
    return undefined;
  }
  if (result.contentType === UnifiedSearchContentContentTypeEnum.Bundle) {
    return getUrlForItemType(Item.Bundle, contentId) ?? undefined;
  }
  if (result.contentType !== UnifiedSearchContentContentTypeEnum.Asset) {
    return undefined;
  }
  return (
    getUrlForItemType(
      source === SearchSource.Avatar ? Item.CatalogAsset : Item.LibraryAsset,
      contentId,
    ) ?? undefined
  );
};

const getCreatorHref = (result: UnifiedSearchContent): string | undefined => {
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

  return (
    <CollectibleItemTile
      thumbnailTargetId={Number(result.contentId) || 0}
      itemType={
        result.contentType === UnifiedSearchContentContentTypeEnum.Bundle ? 'bundle' : 'asset'
      }
      name={contentName}
      thumbnailAlt=''
      thumbnailOverlay={
        <>
          {/* oxlint-disable-next-line react/forbid-elements -- Foundation Button dimensions do not support a responsive image tile. */}
          <button
            type='button'
            className='absolute inset-[0] width-full height-full stroke-none padding-none cursor-pointer bg-[transparent] focus-visible:outline-focus'
            aria-label={selectLabel}
            aria-pressed={isSelected}
            onClick={handleToggle}
          />
          <Checkbox
            className='absolute top-[var(--size-100)] left-[var(--size-100)]'
            size='Medium'
            placement='Start'
            aria-label={selectLabel}
            tabIndex={-1}
            isChecked={isSelected}
            isDisabled={!result.contentId}
            onCheckedChange={handleToggle}
          />
        </>
      }
      nameHref={contentHref}
      creatorDisplayName={
        result.creator?.displayName ? `@${result.creator.displayName}` : undefined
      }
      creatorHref={creatorHref}
      showPrice={false}
      interactionVariant='selectionOnHover'
      className={clsx(
        'group/collectible-tile block min-width-0 width-full height-full padding-small radius-medium transition-colors',
        isSelected ? 'bg-shift-100' : 'bg-[transparent] hover:bg-shift-100',
      )}
    />
  );
};

export default UnifiedMatchesSearchResultTile;
