import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocalStorage } from '@rbx/react-utilities';
import { formatKnowledgeFeedLocalStorageKey } from '../constants/feedConstants';
import type { TFeedItemData } from '../types';
import createFetcher from '../utilities/fetchUtils';

export const getKnowledgeFeedQueryKey = (
  robloxSiteDomain: string,
  surfaceType: string,
  feedTypes?: string[],
) => ['knowledgeFeed', robloxSiteDomain, surfaceType, feedTypes ?? []] as const;

const useKnowledgeFeedQuery = (
  robloxSiteDomain: string,
  surfaceType: string,
  feedTypes?: string[],
) => {
  const fetcher = useMemo(() => createFetcher(robloxSiteDomain), [robloxSiteDomain]);
  const [cachedData, setCachedData] = useLocalStorage<TFeedItemData[] | null>(
    formatKnowledgeFeedLocalStorageKey(surfaceType, feedTypes),
    null,
  );
  const query = useQuery({
    queryKey: getKnowledgeFeedQueryKey(robloxSiteDomain, surfaceType, feedTypes),
    queryFn: ({ signal }) => fetcher.fetchFeedItems(surfaceType, feedTypes, signal),
    enabled: !!surfaceType,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (query.isSuccess) {
      setCachedData(query.data);
    }
  }, [query.data, query.isSuccess, setCachedData]);

  return {
    data: query.data ?? (query.isError && Array.isArray(cachedData) ? cachedData : undefined),
    isPending: query.isPending,
    isError: query.isError,
  };
};

export default useKnowledgeFeedQuery;
