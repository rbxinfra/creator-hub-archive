import { useCallback } from 'react';
import { captureException } from '@sentry/nextjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getChangelogPosts, getPinnedChangelogPosts } from '@modules/clients/creatorUpdatesApi';
import { getDevForumAnnouncements, type TDevForumAnnouncement } from '@modules/home/utils/apiUtils';
import type { ChangelogPostAnnouncement } from '../ChangelogPost';
import { normalizeChangelogTag } from '../ChangelogTags';

const CHANGELOG_STALE_TIME_MS = 5 * 60_000;

type ChangelogPostsOptions = {
  enabled: boolean;
  useChangelogCMS: boolean;
  lang: string;
  tag: string;
};

type ChangelogData = {
  posts: ChangelogPostAnnouncement[];
  pinnedPosts: ChangelogPostAnnouncement[];
  needsPinnedPostsRetry: boolean;
};

type ChangelogSnapshot = ChangelogData & { pinsVersion: number };
type SharedPinnedPosts = {
  tag: string;
  pinnedPosts: ChangelogPostAnnouncement[];
  version: number;
};
const getPinnedPostsCacheKey = (lang: string) => ['changelog', 'pinned-posts', 'cms', lang];

const mapDevForumAnnouncementToChangelogPost = (
  announcement: TDevForumAnnouncement,
): ChangelogPostAnnouncement => ({
  id: announcement.id.toString(),
  title: announcement.title,
  createdAt: announcement.createdAt,
  updatedAt: announcement.bumpedAt ?? announcement.createdAt,
  primaryLinkUrl: announcement.url,
  primaryLinkLabel: null,
  postCount: announcement.postsCount,
  likeCount: announcement.likeCount,
  tags: announcement.tags,
  author: announcement.author,
  imageUrl: announcement.imageUrl,
  youtubeUrl: null,
  views: announcement.views,
  keyTakeaways: announcement.excerpt,
  devForumAnnouncement: announcement,
});

export function useChangelogPosts({ enabled, useChangelogCMS, lang, tag }: ChangelogPostsOptions) {
  const queryClient = useQueryClient();
  const queryKey = useChangelogCMS
    ? ['changelog', 'posts', 'cms', lang, tag]
    : ['changelog', 'posts', 'devforum', tag];
  // Re-read language-wide pins on a tag switch, not on unrelated rerenders.
  const select = useCallback(
    (snapshot: ChangelogSnapshot): ChangelogData => {
      const sharedPins = useChangelogCMS
        ? queryClient.getQueryData<SharedPinnedPosts>(getPinnedPostsCacheKey(lang))
        : undefined;
      return {
        posts: snapshot.posts,
        pinnedPosts:
          sharedPins && sharedPins.tag !== tag ? sharedPins.pinnedPosts : snapshot.pinnedPosts,
        needsPinnedPostsRetry: snapshot.needsPinnedPostsRetry,
      };
    },
    [lang, queryClient, tag, useChangelogCMS],
  );
  return useQuery({
    queryKey,
    queryFn: async (): Promise<ChangelogSnapshot> => {
      if (useChangelogCMS) {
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

        const pinsCacheKey = getPinnedPostsCacheKey(lang);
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
      }

      try {
        const { topics } = await getDevForumAnnouncements('');
        return {
          posts: topics
            .filter(
              (announcement) =>
                tag === 'all' ||
                announcement.tags.some(
                  (announcementTag) => normalizeChangelogTag(announcementTag) === tag,
                ),
            )
            .map(mapDevForumAnnouncementToChangelogPost),
          pinnedPosts: [],
          needsPinnedPostsRetry: false,
          pinsVersion: 0,
        };
      } catch (error) {
        captureException(error);
        throw error;
      }
    },
    select,
    enabled,
    staleTime: (query) => (query.state.data?.needsPinnedPostsRetry ? 0 : CHANGELOG_STALE_TIME_MS),
    // Keep the last feed for the tab session while stale data refreshes in the background.
    gcTime: Infinity,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}
