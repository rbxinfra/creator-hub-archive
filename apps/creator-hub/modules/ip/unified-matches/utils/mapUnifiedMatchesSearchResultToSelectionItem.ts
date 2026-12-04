import type { SearchContent } from '@rbx/client-rights/v1';
import { ClaimItemDiscoveredFromEnum, SearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import { SearchSource, SearchType } from '../../rights/components/matches/SearchEnums';
import {
  type UnifiedMatchesSelectionItem,
  UnifiedMatchesSelectionThumbnailType,
} from '../selection/types';

export const getUnifiedMatchesSearchResultId = (
  source: SearchSource,
  result: SearchContent,
): string => `${source}:${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`;

const mapUnifiedMatchesSearchResultToSelectionItem = (
  source: SearchSource,
  result: SearchContent,
  searchType: SearchType,
  ipFamilyId?: string,
): UnifiedMatchesSelectionItem => ({
  id: getUnifiedMatchesSearchResultId(source, result),
  displayName: result.contentName ?? '',
  creatorDisplayName: result.creator?.displayName,
  thumbnailTargetId: Number(result.contentId) || undefined,
  thumbnailType:
    result.contentType === SearchContentContentTypeEnum.Bundle
      ? UnifiedMatchesSelectionThumbnailType.Bundle
      : UnifiedMatchesSelectionThumbnailType.Asset,
  ...(ipFamilyId ? { ipFamilyId } : {}),
  enforcementMatch: {
    searchContent: result,
    source,
    discoveredFrom:
      searchType === SearchType.Text
        ? ClaimItemDiscoveredFromEnum.OnDemandTextSearch
        : ClaimItemDiscoveredFromEnum.OnDemandImageSearch,
  },
  // The temporary local preview treats Avatar results as eligible; the batch API will be authoritative.
  isLicensingEligible: source === SearchSource.Avatar && ipFamilyId !== undefined,
  isEnforcementEligible: true,
});

export default mapUnifiedMatchesSearchResultToSelectionItem;
