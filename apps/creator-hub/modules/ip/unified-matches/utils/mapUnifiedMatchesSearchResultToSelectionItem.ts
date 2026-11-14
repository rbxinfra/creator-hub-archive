import type { SearchContent } from '@rbx/client-rights/v1';
import type { SearchSource } from '../../rights/components/matches/SearchEnums';
import type { UnifiedMatchesSelectionItem } from '../selection/types';

export const getUnifiedMatchesSearchResultId = (
  source: SearchSource,
  result: SearchContent,
): string => `${source}:${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`;

const mapUnifiedMatchesSearchResultToSelectionItem = (
  source: SearchSource,
  result: SearchContent,
): UnifiedMatchesSelectionItem => ({
  id: getUnifiedMatchesSearchResultId(source, result),
  displayName: result.contentName ?? '',
  creatorDisplayName: result.creator?.displayName,
  thumbnailTargetId: Number(result.contentId) || undefined,
  isLicensingEligible: false,
  isEnforcementEligible: false,
});

export default mapUnifiedMatchesSearchResultToSelectionItem;
