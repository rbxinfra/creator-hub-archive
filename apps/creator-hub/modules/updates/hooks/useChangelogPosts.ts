import { useCallback } from 'react';
import { captureException } from '@sentry/nextjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreatorUpdatesChangelogPost } from '@modules/clients/creatorUpdatesApi';
import { getChangelogPosts, getPinnedChangelogPosts } from '@modules/clients/creatorUpdatesApi';
import { getChangelogPostsQueryKey, getPinnedChangelogPostsQueryKey } from '../queryKeys';

const CHANGELOG_STALE_TIME_MS = 5 * 60_000;

type ChangelogPostsOptions = {
  lang: string;
  tag: string;
};

type ChangelogData = {
  posts: CreatorUpdatesChangelogPost[];
  pinnedPosts: CreatorUpdatesChangelogPost[];
  needsPinnedPostsRetry: boolean;
};

type ChangelogSnapshot = ChangelogData & { pinsVersion: number };
type SharedPinnedPosts = {
  tag: string;
  pinnedPosts: CreatorUpdatesChangelogPost[];
  version: number;
};

export function useChangelogPosts({ lang, tag }: ChangelogPostsOptions) {
  const queryClient = useQueryClient();
  const queryKey = getChangelogPostsQueryKey(lang, tag);
  // Re-read language-wide pins on a tag switch, not on unrelated rerenders.
  const select = useCallback(
    (snapshot: ChangelogSnapshot): ChangelogData => {
      const sharedPins = queryClient.getQueryData<SharedPinnedPosts>(
        getPinnedChangelogPostsQueryKey(lang),
      );
      return {
        posts: snapshot.posts,
        pinnedPosts:
          sharedPins && sharedPins.tag !== tag ? sharedPins.pinnedPosts : snapshot.pinnedPosts,
        needsPinnedPostsRetry: snapshot.needsPinnedPostsRetry,
      };
    },
    [lang, queryClient, tag],
  );
  return useQuery({
    queryKey,
    queryFn: async (): Promise<ChangelogSnapshot> => {
      // Publish one snapshot only after both requests settle, preserving pinned-first ordering.
      const [postsResult, pinsResult] = await Promise.allSettled([
        getChangelogPosts({ lang, tag: tag === 'all' ? undefined : tag }),
        getPinnedChangelogPosts({ lang }),
      ]);
      if (pinsResult.status === 'rejected') {
        captureException(pinsResult.reason);
      }
      if (postsResult.status === 'rejected') {
        captureException(postsResult.reason);
        throw postsResult.reason;
      }

      const pinsCacheKey = getPinnedChangelogPostsQueryKey(lang);
      const sharedPins = queryClient.getQueryData<SharedPinnedPosts>(pinsCacheKey);
      // A pins outage must not block new posts or discard the last known pins in this language.
      const pinnedPosts =
        pinsResult.status === 'fulfilled' ? pinsResult.value : (sharedPins?.pinnedPosts ?? []);
      const pinsVersion = (sharedPins?.version ?? 0) + 1;
      queryClient.setQueryDefaults(pinsCacheKey, { gcTime: Infinity });
      queryClient.setQueryData<SharedPinnedPosts>(pinsCacheKey, {
        tag,
        pinnedPosts,
        version: pinsVersion,
      });
      return {
        posts: postsResult.value,
        pinnedPosts,
        needsPinnedPostsRetry: pinsResult.status === 'rejected',
        // Re-run selection even if this response matches the tag's older cached snapshot.
        pinsVersion,
      };
    },
    select,
    staleTime: (query) => (query.state.data?.needsPinnedPostsRetry ? 0 : CHANGELOG_STALE_TIME_MS),
    // Keep the last feed for the tab session while stale data refreshes in the background.
    gcTime: Infinity,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}
