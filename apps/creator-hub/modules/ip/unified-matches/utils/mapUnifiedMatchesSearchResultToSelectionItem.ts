import type { SearchContent, UnifiedSearchContent } from '@rbx/client-rights/v1';
import {
  ClaimItemDiscoveredFromEnum,
  UnifiedSearchContentContentTypeEnum,
} from '@rbx/client-rights/v1';
import { SearchSource, SearchType } from '../../rights/components/matches/SearchEnums';
import {
  type UnifiedMatchesLicensingTarget,
  type UnifiedMatchesSelectionItem,
  UnifiedMatchesSelectionThumbnailType,
} from '../selection/types';

export const getUnifiedMatchesSearchResultId = (
  source: SearchSource,
  result: Pick<UnifiedSearchContent, 'contentId' | 'contentType'>,
): string => `${source}:${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`;

const mapUnifiedMatchesSearchResultToSelectionItem = (
  source: SearchSource,
  result: UnifiedSearchContent,
  searchType: SearchType,
  ipFamilyId?: string,
): UnifiedMatchesSelectionItem => {
  const contentId = Number(result.contentId);
  const hasValidContentId = Number.isSafeInteger(contentId) && contentId > 0;
  const isSupportedContentType =
    result.contentType === UnifiedSearchContentContentTypeEnum.Asset ||
    result.contentType === UnifiedSearchContentContentTypeEnum.Bundle;
  const enforcementSearchContent: SearchContent = {
    contentId: result.contentId,
    contentName: result.contentName,
    contentType: result.contentType,
    creator: result.creator,
  };
  const licensingTarget: UnifiedMatchesLicensingTarget | undefined =
    hasValidContentId && isSupportedContentType
      ? {
          contentId,
          contentType:
            result.contentType === UnifiedSearchContentContentTypeEnum.Asset ? 'asset' : 'bundle',
          ...(result.sourceReference ? { sourceReference: result.sourceReference } : {}),
        }
      : undefined;

  return {
    id: getUnifiedMatchesSearchResultId(source, result),
    displayName: result.contentName ?? '',
    creatorDisplayName: result.creator?.displayName,
    ...(hasValidContentId ? { thumbnailTargetId: contentId } : {}),
    thumbnailType:
      result.contentType === UnifiedSearchContentContentTypeEnum.Bundle
        ? UnifiedMatchesSelectionThumbnailType.Bundle
        : UnifiedMatchesSelectionThumbnailType.Asset,
    ...(ipFamilyId ? { ipFamilyId } : {}),
    ...(licensingTarget ? { licensingTarget } : {}),
    enforcementMatch: {
      searchContent: enforcementSearchContent,
      source,
      discoveredFrom:
        searchType === SearchType.Text
          ? ClaimItemDiscoveredFromEnum.OnDemandTextSearch
          : ClaimItemDiscoveredFromEnum.OnDemandImageSearch,
    },
    isLicensingEligible:
      source === SearchSource.Avatar && Boolean(ipFamilyId) && licensingTarget !== undefined,
    isEnforcementEligible: true,
  };
};

export default mapUnifiedMatchesSearchResultToSelectionItem;
