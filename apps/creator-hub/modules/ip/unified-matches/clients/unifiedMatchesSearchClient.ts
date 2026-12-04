import type { SearchQuery, SearchResponse } from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';
import type { SearchType } from '../../rights/components/matches/SearchEnums';

export interface UnifiedMatchesSearchRequest {
  accountId: string;
  ipFamilyId: string;
  searchType: SearchType;
  query: SearchQuery;
  pageToken: string;
  source: 'avatar' | 'creator';
  category: string;
}

export const isItemActionContractAvailable = (): boolean => {
  // TODO - MUS-2902 - aquach - Enable account-scoped item actions.
  return false;
};

export const searchUnifiedMatches = ({
  accountId,
  ipFamilyId,
  searchType,
  query,
  pageToken,
  source,
  category,
}: UnifiedMatchesSearchRequest): Promise<SearchResponse> => {
  // TODO MUS-2842 / MUS-2902: Replace this user-scoped search call with the
  // account-scoped Unified Rights contract before enabling downstream actions.
  void accountId;
  void ipFamilyId;
  return rightsClient.search(searchType, query, pageToken, source, category);
};
