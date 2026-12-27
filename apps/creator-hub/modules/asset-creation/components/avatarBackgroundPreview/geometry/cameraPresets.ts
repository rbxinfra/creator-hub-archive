import type { Vec3 } from './cycloramaGeometry';

export type CameraPreset = {
  position: Vec3;
  lookAt: Vec3;
  verticalFovDeg: number;
};

export type CameraPresetId =
  | 'tryOn'
  | 'headshot'
  | 'bust'
  | 'appMarketplacePortrait'
  | 'appMarketplaceLandscape'
  | 'appProfile';

/**
 * Extents of the avatar in the default-avatar images (`defaultAvatar.ts`: user 1, R15 at all
 * scales 1.0, classic body, baseball cap), in studs. Thumbnail cameras frame each avatar from its
 * own extents, so these make the Default avatar preview match; other avatars drift slightly.
 * Update them if the default-avatar images change.
 */
export const DEFAULT_AVATAR = {
  height: 5.3,
  width: 4,
  headCenterY: 4.55,
} as const;

const degToRad = (deg: number) => (deg * Math.PI) / 180;

// Mirrors the full-body path of the Thumbnailing package's CameraUtility (XRotForFullBody = 15,
// DistanceScaleForFullBody = 1, 1.1 margin) with AvatarBackgroundUtility.GetDefaultCamera (FOV 30).
const FULL_BODY_FOV_DEG = 30;
const FULL_BODY_PITCH_DEG = 15;
const FULL_BODY_MARGIN = 1.1;

const buildTryOnCamera = (): CameraPreset => {
  const centerY = DEFAULT_AVATAR.height / 2;
  const halfExtent = Math.max(DEFAULT_AVATAR.width / 2, DEFAULT_AVATAR.height / 2);
  const distance = (halfExtent * FULL_BODY_MARGIN) / Math.tan(degToRad(FULL_BODY_FOV_DEG / 2));
  const pitch = degToRad(FULL_BODY_PITCH_DEG);
  return {
    position: [0, centerY + Math.sin(pitch) * distance, -Math.cos(pitch) * distance],
    lookAt: [0, centerY, 0],
    verticalFovDeg: FULL_BODY_FOV_DEG,
  };
};

// Closeup.lua (non-custom path): 3 studs in front of the head, level, at the thumbnail service's
// HeadshotMinZoom FOV. AvatarBust.lua aims 0.5 studs lower (BustCameraYOffset) at BustMinZoom.
const HEADSHOT_DISTANCE = 3;
const HEADSHOT_FOV_DEG = 30;
const BUST_FOV_DEG = 55;
const BUST_LOOK_OFFSET: Vec3 = [0.07, -0.5, 0];

const headshotPosition: Vec3 = [0, DEFAULT_AVATAR.headCenterY, -HEADSHOT_DISTANCE];

// lua-apps CameraManager while browsing Marketplace (not the centered TryOnItem view): FOV 50 over
// the whole screen, from the avatar's front at focusY * zoomToFocusHeightRatio, raised to a downward
// tilt that grows with that distance, then aimed so the focus lands focusScreenOffsetY above the
// screen center (in half-screen units) clear of the item UI. Assumes
// FFlagIncreaseMarketplaceContentHeight and FFlagAXCameraLevelHorizon are on.
const APP_MARKETPLACE_FOV_DEG = 50;
const APP_MARKETPLACE_MAX_TILT_DEG = 6.5;

type AppMarketplaceFraming = {
  zoomToFocusHeightRatio: number;
  focusHeightScale: number;
  minZoom: number;
  maxZoom: number;
  focusScreenOffsetY: number;
};

// Portrait (phones): cameraCenterScreenPosition's -0.5 scale plus top-bar and safe-area pixel
// offsets that vary by device keep the avatar above the item sheet; 0.42 matches an iPhone 9:19.5
// screenshot.
const APP_MARKETPLACE_PORTRAIT: AppMarketplaceFraming = {
  zoomToFocusHeightRatio: 10.9,
  focusHeightScale: 0.4,
  minZoom: 5,
  maxZoom: 40,
  focusScreenOffsetY: 0.42,
};

// Landscape (desktop): the -30px offset lifts the focus 0.056 half-screens on a 1080p window. The
// app also turns the camera about 26 degrees (LandscapeNavWidth 0.6 scale) to center the avatar in
// the scene beside the item grid; the preview faces the backdrop instead, which sees nearly the
// same part of the image without slanting the wall.
const APP_MARKETPLACE_LANDSCAPE: AppMarketplaceFraming = {
  zoomToFocusHeightRatio: 3.84,
  focusHeightScale: 0.5,
  minZoom: 3,
  maxZoom: 20,
  focusScreenOffsetY: 0.056,
};

const buildAppMarketplaceCamera = ({
  zoomToFocusHeightRatio,
  focusHeightScale,
  minZoom,
  maxZoom,
  focusScreenOffsetY,
}: AppMarketplaceFraming): CameraPreset => {
  const focusY = Math.min(DEFAULT_AVATAR.headCenterY, DEFAULT_AVATAR.height * focusHeightScale);
  const zoom = focusY * zoomToFocusHeightRatio;
  const zoomAlpha = Math.min(1, Math.max(0, (zoom - minZoom) / (maxZoom - minZoom)));
  const tilt = degToRad(APP_MARKETPLACE_MAX_TILT_DEG) * zoomAlpha;
  const aimOffset = Math.atan(Math.tan(degToRad(APP_MARKETPLACE_FOV_DEG / 2)) * focusScreenOffsetY);
  const position: Vec3 = [0, focusY + zoom * Math.tan(tilt), -zoom];
  const pitch = tilt + aimOffset;
  return {
    position,
    lookAt: [0, position[1] - Math.tan(pitch) * zoom, 0],
    verticalFovDeg: APP_MARKETPLACE_FOV_DEG,
  };
};

// lua-apps DisplayBackground (profile header avatar): FOV 70, camera on the avatar's axis at the
// distance that fits its height plus 2 studs of animation headroom (6.5 to 8 studs), aimed at its
// center 10 studs past it. The app stands feet at y = -3; shifted so they sit at y = 0 here. Only
// frames the avatar; the profile header background is a flat image.
const APP_PROFILE_FOV_DEG = 70;
const APP_PROFILE_FEET_Y = -3;
const APP_PROFILE_ANIMATION_PADDING = 2;
const APP_PROFILE_MIN_DISTANCE = 6.5;
const APP_PROFILE_MAX_DISTANCE = 8;
const APP_PROFILE_LOOK_AHEAD = 10;

const buildAppProfileCamera = (): CameraPreset => {
  const fitDistance =
    (DEFAULT_AVATAR.height + APP_PROFILE_ANIMATION_PADDING) /
    (2 * Math.tan(degToRad(APP_PROFILE_FOV_DEG / 2)));
  const distance = Math.min(
    APP_PROFILE_MAX_DISTANCE,
    Math.max(APP_PROFILE_MIN_DISTANCE, fitDistance),
  );
  return {
    position: [0, -APP_PROFILE_FEET_Y, -distance],
    lookAt: [0, DEFAULT_AVATAR.height / 2, APP_PROFILE_LOOK_AHEAD],
    verticalFovDeg: APP_PROFILE_FOV_DEG,
  };
};

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  tryOn: buildTryOnCamera(),
  headshot: {
    position: headshotPosition,
    lookAt: [0, DEFAULT_AVATAR.headCenterY, 0],
    verticalFovDeg: HEADSHOT_FOV_DEG,
  },
  bust: {
    position: headshotPosition,
    lookAt: [
      BUST_LOOK_OFFSET[0],
      DEFAULT_AVATAR.headCenterY + BUST_LOOK_OFFSET[1],
      BUST_LOOK_OFFSET[2],
    ],
    verticalFovDeg: BUST_FOV_DEG,
  },
  appMarketplacePortrait: buildAppMarketplaceCamera(APP_MARKETPLACE_PORTRAIT),
  appMarketplaceLandscape: buildAppMarketplaceCamera(APP_MARKETPLACE_LANDSCAPE),
  appProfile: buildAppProfileCamera(),
};
