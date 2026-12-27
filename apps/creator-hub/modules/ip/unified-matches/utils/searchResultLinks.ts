import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import {
  SearchContentCreatorTypeEnum,
  UnifiedSearchContentContentTypeEnum,
} from '@rbx/client-rights/v1';
import { Item } from '@modules/miscellaneous/common';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import { getUrlForItemType } from '@modules/miscellaneous/urls';
import { getCreatorUrl } from '@modules/miscellaneous/urls/www';
import { SearchSource } from '../../rights/components/matches/SearchEnums';

export const getSearchResultContentHref = (
  result: UnifiedSearchContent,
  source: SearchSource,
): string | undefined => {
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

export const getSearchResultCreatorHref = (result: UnifiedSearchContent): string | undefined => {
  const creatorId = Number(result.creator?.id);
  if (!creatorId || !result.creator?.type) {
    return undefined;
  }
  const creatorType =
    result.creator.type === SearchContentCreatorTypeEnum.Group ? Creator.Group : Creator.User;
  return getCreatorUrl(creatorType, creatorId) ?? undefined;
};
