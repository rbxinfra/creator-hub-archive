import type { CreatorUpdatesChangelogPost } from '@modules/clients/creatorUpdatesApi';

export type TDevForumUser = {
  id: number;
  name: string;
  avatarSrc: string;
};

export type TDevForumAnnouncement = {
  id: number | string;
  slug: string;
  title: string;
  createdAt: string;
  bumpedAt?: string;
  url: string;
  postsCount: number;
  likeCount: number;
  users: TDevForumUser[];
  tags: string[];
  author: string;
  imageUrl: string | null;
  views: number;
  isNew: boolean;
  subTitle: string | null;
  excerpt: string | null;
};

// Extracts the very first line from a plain-text excerpt.
// Returns null if excerpt is null/empty or first line is blank.
export const extractSubtitleFromExcerpt = (excerpt: string | null): string | null => {
  if (!excerpt) {
    return null;
  }

  const firstLine = excerpt.split(/\r?\n/, 1)[0].trim();

  return firstLine.length ? firstLine : null;
};

const isPostRecentWithinDays = (dateISO: string, days: number, now = Date.now()): boolean => {
  const t = Date.parse(dateISO);
  if (Number.isNaN(t)) {
    return false;
  }
  return now - t <= days * 24 * 60 * 60 * 1000;
};

// A changelog post counts as new on Home for this many days after it's posted.
const HOME_ANNOUNCEMENT_RECENCY_DAYS = 2;

export const mapChangelogPostToHomeAnnouncement = (
  post: CreatorUpdatesChangelogPost,
): TDevForumAnnouncement => {
  const isNew = isPostRecentWithinDays(post.createdAt, HOME_ANNOUNCEMENT_RECENCY_DAYS);

  return {
    id: post.id,
    slug: post.id,
    title: post.title,
    createdAt: post.createdAt,
    bumpedAt: post.updatedAt,
    url: post.primaryLinkUrl ?? '',
    postsCount: post.postCount ?? 0,
    likeCount: post.likeCount ?? 0,
    users: [],
    tags: post.tags,
    author: post.author ?? '',
    imageUrl: post.imageUrl ?? null,
    views: post.views ?? 0,
    isNew,
    subTitle: extractSubtitleFromExcerpt(post.keyTakeaways ?? null),
    excerpt: post.keyTakeaways ?? null,
  };
};

export type TGroupPermissions = {
  groupPostsPermissions: {
    viewWall: boolean;
    postToWall: boolean;
    deleteFromWall: boolean;
    viewStatus: boolean;
    postToStatus: boolean;
  };
  groupMembershipPermissions: {
    changeRank: boolean;
    inviteMembers: boolean;
    removeMembers: boolean;
  };
  groupManagementPermissions: {
    manageRelationships: boolean;
    manageClan: boolean;
    viewAuditLogs: boolean;
  };
  groupEconomyPermissions: {
    spendGroupFunds: boolean;
    createItems: boolean;
    manageItems: boolean;
    addGroupPlaces: boolean;
    manageGroupGames: boolean;
    viewGroupPayouts: boolean;
    viewAnalytics: boolean;
  };
  groupOpenCloudPermissions: {
    useCloudAuthentication: boolean;
    administerCloudAuthentication: boolean;
  };
};

export const getGroupMembership = async (groupId: string) => {
  const response = await fetch(
    `https://groups.${process.env.robloxSiteDomain}/v1/groups/${groupId}/membership`,
    { credentials: 'include' },
  );
  // eslint-disable-next-line typescript/no-unsafe-type-assertion -- Legacy raw fetch path; revert keeps existing behavior.
  const { permissions } = (await response.json()) as {
    permissions: TGroupPermissions;
  };

  return permissions;
};
