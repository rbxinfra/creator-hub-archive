import type { CameraPresetId } from './geometry/cameraPresets';
import type { ScreenWindow } from './geometry/warp';

export type PreviewDevice = 'mobile' | 'desktop' | 'web';

export type PlacementId = 'marketplaceTile' | 'marketplaceTryOn' | 'profileBanner' | 'avatarPog';

export type VariantId = 'default' | 'sideSheet' | 'fullView';

export type BrowserWidth = 'small' | 'medium' | 'large';

export type PreviewRenderer =
  /** Flat center crop of the image, as the marketplace tile renderer produces. */
  | { kind: 'flatCover'; zoom: number }
  /**
   * Flat CSS background with `background-size: auto {sizePct}%` at `center {posYPct}%`. The
   * full-body avatar is framed by `avatarCamera` when set, otherwise stood on the bottom edge.
   */
  | { kind: 'flatBanner'; sizePct: number; posYPct: number; avatarCamera?: CameraPresetId }
  /**
   * The image on the 3D backdrop, seen through a thumbnail or app camera. `screenWindow` is set
   * when the camera frames a whole screen but the frame only shows the part UI leaves uncovered.
   */
  | { kind: 'warp'; camera: CameraPresetId; screenWindow?: ScreenWindow };

export type PreviewFrame =
  | {
      kind: 'aspectRatio';
      width: number;
      height: number;
      isCircular?: boolean;
      /** On-screen width of the real surface; unset frames fill the panel. */
      displayWidthPx?: number;
    }
  | { kind: 'browserWidth'; heightPx: number; widthsPx: Record<BrowserWidth, number> };

export type PlacementVariant = {
  id: VariantId;
  frame: PreviewFrame;
  renderer: PreviewRenderer;
  avatarLayer: 'none' | 'fullBody' | 'headshot';
  /** True where the surface's real framing isn't confirmed yet, so the preview shows a disclaimer. */
  isApproximate: boolean;
};

export type Placement = {
  id: PlacementId;
  variants: [PlacementVariant, ...PlacementVariant[]];
};

// rcc-jobs-lua-scripts thumbnails/Background.lua zooms in to hide the faded image edges.
const MARKETPLACE_TILE_ZOOM = 1.5;

// web-frontend profilePlatform main.css: the profile header band.
const WEB_PROFILE_BANNER = { sizePct: 250, posYPct: 64 } as const;
const WEB_PROFILE_BANNER_HEIGHT_PX = 300;

// Placeholder widths until Design confirms the Small, Medium, and Large browser presets.
const BROWSER_WIDTHS_PX: Record<BrowserWidth, number> = { small: 600, medium: 1000, large: 1400 };

// Tiles and profile pictures crop the image the same way on every device; only their on-screen
// size varies, with device and window: about 114 to 222px for Marketplace tiles (app item grids,
// the web catalog's minmax(200px, 1fr) columns) and 88 to 128px for profile pictures (the app
// profile header, the web avatar-headshot-lg). One typical size shows how small the image gets.
const MARKETPLACE_TILE_PX = 150;
const PROFILE_PICTURE_PX = 100;

const marketplaceTile: Placement = {
  id: 'marketplaceTile',
  variants: [
    {
      id: 'default',
      frame: { kind: 'aspectRatio', width: 1, height: 1, displayWidthPx: MARKETPLACE_TILE_PX },
      renderer: { kind: 'flatCover', zoom: MARKETPLACE_TILE_ZOOM },
      avatarLayer: 'none',
      isApproximate: false,
    },
  ],
};

const avatarPog: Placement = {
  id: 'avatarPog',
  variants: [
    {
      id: 'default',
      frame: {
        kind: 'aspectRatio',
        width: 1,
        height: 1,
        isCircular: true,
        displayWidthPx: PROFILE_PICTURE_PX,
      },
      renderer: { kind: 'warp', camera: 'headshot' },
      avatarLayer: 'headshot',
      isApproximate: false,
    },
  ],
};

// Web try-on is the full-body thumbnail. The apps show the live 3D scene (the same backdrop) through
// CameraManager, framing the whole screen while browsing Marketplace. On Mobile the item sheet
// covers the bottom 60% of the portrait screen, and the square frame trims a little off the sides
// of the visible band; the visible width varies with the phone's aspect ratio (9:19.5 matches
// current iPhones). On Desktop the scene beside the item grid shows the avatar in a 16:9 window,
// and the 9:16 frame is the full-height strip around it, viewed head-on (see
// APP_MARKETPLACE_LANDSCAPE); the visible area varies with the window size.
const MOBILE_MARKETPLACE_SCREEN: ScreenWindow = {
  screenAspectRatio: 9 / 19.5,
  top: 0,
  bottom: 0.4,
};
const DESKTOP_MARKETPLACE_SCREEN: ScreenWindow = {
  screenAspectRatio: 16 / 9,
  top: 0,
  bottom: 1,
};

const createTryOn = (
  width: number,
  height: number,
  camera: CameraPresetId,
  isApproximate: boolean,
  screenWindow?: ScreenWindow,
): Placement => ({
  id: 'marketplaceTryOn',
  variants: [
    {
      id: 'default',
      frame: { kind: 'aspectRatio', width, height },
      renderer: { kind: 'warp', camera, ...(screenWindow && { screenWindow }) },
      avatarLayer: 'fullBody',
      isApproximate,
    },
  ],
});

// The Desktop app's full profile page is this same web page in a web view (lua-apps
// AppPage.ViewUserProfile).
const webBannerVariant = (id: VariantId): PlacementVariant => ({
  id,
  frame: {
    kind: 'browserWidth',
    heightPx: WEB_PROFILE_BANNER_HEIGHT_PX,
    widthsPx: BROWSER_WIDTHS_PX,
  },
  renderer: { kind: 'flatBanner', ...WEB_PROFILE_BANNER },
  avatarLayer: 'fullBody',
  isApproximate: false,
});

// lua-apps UserProfileAvatar: on the 4:3 profile header (Mobile and the Desktop side sheet), the
// background is a ScaleType.Crop image 1.35x the header, centered at 40% of its height. As a
// CSS-style background: height 135%, positioned so its top is at 0.4 - 1.35 / 2.
const APP_PROFILE_BACKGROUND_SCALE = 1.35;
const APP_PROFILE_BACKGROUND_CENTER_Y = 0.4;
export const APP_PROFILE_BANNER = {
  sizePct: APP_PROFILE_BACKGROUND_SCALE * 100,
  posYPct:
    ((APP_PROFILE_BACKGROUND_CENTER_Y - APP_PROFILE_BACKGROUND_SCALE / 2) /
      (1 - APP_PROFILE_BACKGROUND_SCALE)) *
    100,
} as const;

const appBannerVariant = (id: VariantId): PlacementVariant => ({
  id,
  frame: { kind: 'aspectRatio', width: 4, height: 3 },
  renderer: { kind: 'flatBanner', ...APP_PROFILE_BANNER, avatarCamera: 'appProfile' },
  avatarLayer: 'fullBody',
  isApproximate: false,
});

export const PREVIEW_DEVICES: readonly PreviewDevice[] = ['mobile', 'desktop', 'web'];

export const PREVIEW_PLACEMENTS: Record<PreviewDevice, Placement[]> = {
  mobile: [
    marketplaceTile,
    createTryOn(1, 1, 'appMarketplacePortrait', true, MOBILE_MARKETPLACE_SCREEN),
    { id: 'profileBanner', variants: [appBannerVariant('default')] },
    avatarPog,
  ],
  desktop: [
    marketplaceTile,
    createTryOn(9, 16, 'appMarketplaceLandscape', true, DESKTOP_MARKETPLACE_SCREEN),
    {
      id: 'profileBanner',
      variants: [appBannerVariant('sideSheet'), webBannerVariant('fullView')],
    },
    avatarPog,
  ],
  web: [
    marketplaceTile,
    createTryOn(1, 1, 'tryOn', false),
    { id: 'profileBanner', variants: [webBannerVariant('default')] },
    avatarPog,
  ],
};

/** Width-to-height ratio of a frame; browser-width frames depend on the selected preset. */
export const getFrameAspectRatio = (frame: PreviewFrame, browserWidth: BrowserWidth) =>
  frame.kind === 'aspectRatio'
    ? frame.width / frame.height
    : frame.widthsPx[browserWidth] / frame.heightPx;
