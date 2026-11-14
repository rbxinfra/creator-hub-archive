import { useEffect, useMemo } from 'react';
import type { InfiniteData, QueryKey } from '@tanstack/react-query';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { ErrorResponse, SearchQuery, SearchResponse } from '@rbx/client-rights/v1';
import { ErrorResponseFromJSON } from '@rbx/client-rights/v1';
import { getResponseFromError } from '@modules/clients/utils';
import { SearchType } from '../../rights/components/matches/SearchEnums';
import { searchUnifiedMatches } from '../clients/unifiedMatchesSearchClient';
import { UNIFIED_MATCHES_SEARCH_QUERY_KEY } from '../queryKeys';

interface UseUnifiedMatchesSearchQueryOptions {
  accountId: string;
  ipFamilyId: string;
  searchType: SearchType;
  query: SearchQuery;
  source: 'avatar' | 'creator';
  category: string;
}

const useUnifiedMatchesSearchQuery = ({
  accountId,
  ipFamilyId,
  searchType,
  query,
  source,
  category,
}: UseUnifiedMatchesSearchQueryOptions) => {
  const hasIpContentIds = Boolean(query.ipContentIds?.length);
  const hasSearchInput =
    searchType === SearchType.Image
      ? Boolean(query.imageId) || hasIpContentIds
      : Boolean(query.text) || hasIpContentIds;
  const queryKey = useMemo(
    () => [
      ...UNIFIED_MATCHES_SEARCH_QUERY_KEY,
      accountId,
      ipFamilyId,
      searchType,
      query,
      category,
      source,
    ],
    [accountId, category, ipFamilyId, query, searchType, source],
  );

  const searchResponse = useInfiniteQuery<
    SearchResponse,
    ErrorResponse,
    InfiniteData<SearchResponse>,
    QueryKey,
    string
  >({
    queryKey,
    queryFn: async ({ pageParam }) => {
      try {
        return await searchUnifiedMatches({
          accountId,
          ipFamilyId,
          searchType,
          query,
          pageToken: pageParam,
          source,
          category,
        });
      } catch (error) {
        const response = getResponseFromError(error);
        // oxlint-disable-next-line typescript/only-throw-error -- generated API error type
        throw ErrorResponseFromJSON(await response?.json());
      }
    },
    enabled: Boolean(ipFamilyId) && hasSearchInput,
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    initialPageParam: '',
    staleTime: Infinity,
    gcTime: 0,
  });
  const { data, fetchNextPage, hasNextPage, isSuccess } = searchResponse;

  useEffect(() => {
    const pages = data?.pages;
    if (
      hasNextPage &&
      isSuccess &&
      pages?.length &&
      pages[pages.length - 1]?.matches?.length === 0
    ) {
      fetchNextPage({ cancelRefetch: false }).catch(() => undefined);
    }
  }, [data, fetchNextPage, hasNextPage, isSuccess]);

  return searchResponse;
};

export default useUnifiedMatchesSearchQuery;
