import type { ContentBounds } from './utils/pixels';

const basePath = `${process.env.assetPathPrefix}/avatarBackgroundPreview`;

/**
 * Transparent avatar thumbnails that stand in front of every background preview. Exported from
 * the Roblox account (user 1) as a placeholder until Design approves a default outfit; regenerate
 * from `/v1/users/avatar` (720x720) and `/v1/users/avatar-headshot` (420x420) as PNG, then convert
 * to lossless WebP that keeps transparent pixels exact, so `fullBodyBounds` still matches.
 */
export const DEFAULT_AVATAR_IMAGES = {
  fullBodyUrl: `${basePath}/default-avatar-full-body.webp`,
  headshotUrl: `${basePath}/default-avatar-headshot.webp`,
  // Precomputed because static files may be served from an origin the canvas can't read back.
  fullBodyBounds: {
    left: 0.3097,
    top: 0.1514,
    right: 0.7139,
    bottom: 0.8125,
  } satisfies ContentBounds,
};
