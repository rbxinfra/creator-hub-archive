export const getChangelogPostsQueryKey = (lang: string, tag: string) =>
  ['changelog', 'posts', 'cms', lang, tag] as const;

export const getPinnedChangelogPostsQueryKey = (lang: string) =>
  ['changelog', 'pinned-posts', 'cms', lang] as const;
