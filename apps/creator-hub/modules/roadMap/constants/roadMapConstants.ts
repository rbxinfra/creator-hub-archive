import type { TVideoSource } from '@modules/landing/common/types';

export const ROAD_MAP_ASSET_BASE_PATH = `${process.env.assetPathPrefix}/roadmap`;
export const bannerLeftImg = `${ROAD_MAP_ASSET_BASE_PATH}/banner_left.webp`;
export const bannerRightImg = `${ROAD_MAP_ASSET_BASE_PATH}/banner_right.webp`;

export const heroBackgroundPoster = `${ROAD_MAP_ASSET_BASE_PATH}/creator_roadmap_sizzle_poster.webp`;
export const heroBackgroundVideoSources: Array<TVideoSource> = [
  {
    url: `${ROAD_MAP_ASSET_BASE_PATH}/creator_roadmap_sizzle.webm`,
    type: 'video/webm',
  },
  {
    url: `${ROAD_MAP_ASSET_BASE_PATH}/creator_roadmap_sizzle.mp4`,
    type: 'video/mp4',
  },
];

export const creatorRoadmapDevForumPostUrl =
  'https://devforum.roblox.com/t/creator-roadmap-2026-fall-update/4880208';

export const releaseRoadmapDevForumPostUrl = true;
