import {
  UnifiedSearchRequestSourceEnum,
  UnifiedSearchRequestTypeEnum,
  type SearchQuery,
  type UnifiedSearchResponse,
} from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';
import { SearchType } from '../../rights/components/matches/SearchEnums';

export interface UnifiedMatchesSearchRequest {
  accountId: string;
  searchType: SearchType;
  query: SearchQuery;
  pageToken: string;
  source: 'avatar' | 'development';
  category: string;
}

export const searchUnifiedMatches = ({
  accountId,
  searchType,
  query,
  pageToken,
  source,
  category,
}: UnifiedMatchesSearchRequest): Promise<UnifiedSearchResponse> =>
  rightsClient.unifiedSearch(accountId, {
    source:
      source === 'avatar'
        ? UnifiedSearchRequestSourceEnum.Avatar
        : UnifiedSearchRequestSourceEnum.Development,
    type:
      searchType === SearchType.Image
        ? UnifiedSearchRequestTypeEnum.Image
        : UnifiedSearchRequestTypeEnum.Text,
    ipContentIds: query.ipContentIds ?? [],
    ...(pageToken ? { pageToken } : {}),
    ...(category ? { category } : {}),
  });
