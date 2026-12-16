import { CAMERA_PRESETS, DEFAULT_AVATAR } from '../geometry/cameraPresets';
import type { ScreenWindow, WarpGrid } from '../geometry/warp';
import { computeWarpGrid, projectToFrame } from '../geometry/warp';
import type { PreviewAvatarImages } from '../hooks/usePreviewAvatar';
import type { BrowserWidth, PlacementVariant } from '../previewPlacements';
import { getFrameAspectRatio } from '../previewPlacements';
import type { PreparedBackground } from './canvas';
import { drawWarpedImage } from './canvas';
import { getBannerImageRect, getCoverCropSource } from './flatCrops';
import { toCssColor } from './pixels';

/** Canvas width for fixed-ratio frames; the card scales it down, so this keeps 2x displays crisp. */
const ASPECT_FRAME_CANVAS_WIDTH = 800;
const WARP_GRID_COLUMNS = 32;
const MIN_WARP_GRID_ROWS = 8;

export const getCanvasSize = (variant: PlacementVariant, browserWidth: BrowserWidth) => {
  const { frame } = variant;
  if (frame.kind === 'browserWidth') {
    return { width: frame.widthsPx[browserWidth], height: frame.heightPx };
  }
  return {
    width: ASPECT_FRAME_CANVAS_WIDTH,
    height: Math.round((ASPECT_FRAME_CANVAS_WIDTH * frame.height) / frame.width),
  };
};

const warpGridCache = new Map<string, WarpGrid>();

const getWarpGrid = (
  cameraId: keyof typeof CAMERA_PRESETS,
  aspectRatio: number,
  screenWindow?: ScreenWindow,
) => {
  const windowKey = screenWindow
    ? `${screenWindow.screenAspectRatio.toFixed(4)}:${screenWindow.top}:${screenWindow.bottom}`
    : 'full';
  const key = `${cameraId}:${aspectRatio.toFixed(4)}:${windowKey}`;
  let grid = warpGridCache.get(key);
  if (!grid) {
    const rows = Math.max(MIN_WARP_GRID_ROWS, Math.round(WARP_GRID_COLUMNS / aspectRatio));
    grid = computeWarpGrid(
      CAMERA_PRESETS[cameraId],
      aspectRatio,
      WARP_GRID_COLUMNS,
      rows,
      screenWindow,
    );
    warpGridCache.set(key, grid);
  }
  return grid;
};

/** Draws the trimmed full-body avatar so its feet and head top land at the given frame rows. */
const drawFullBodyAvatar = (
  context: CanvasRenderingContext2D,
  avatar: PreviewAvatarImages,
  centerX: number,
  topY: number,
  bottomY: number,
) => {
  const { fullBody, fullBodyBounds: bounds } = avatar;
  const visibleHeight = (bounds.bottom - bounds.top) * fullBody.naturalHeight;
  if (visibleHeight <= 0) {
    return;
  }
  const scale = (bottomY - topY) / visibleHeight;
  const width = fullBody.naturalWidth * scale;
  const height = fullBody.naturalHeight * scale;
  const visibleCenterX = ((bounds.left + bounds.right) / 2) * width;
  context.drawImage(fullBody, centerX - visibleCenterX, topY - bounds.top * height, width, height);
};

export type RenderPlacementOptions = {
  variant: PlacementVariant;
  browserWidth: BrowserWidth;
  background: PreparedBackground;
  avatar: PreviewAvatarImages | null;
};

export const renderPlacement = (
  context: CanvasRenderingContext2D,
  { variant, browserWidth, background, avatar }: RenderPlacementOptions,
) => {
  const { width, height } = context.canvas;
  const { renderer } = variant;
  context.clearRect(0, 0, width, height);
  context.fillStyle = toCssColor(background.edgeColor);
  context.fillRect(0, 0, width, height);

  if (renderer.kind === 'flatCover') {
    const source = getCoverCropSource(width / height, renderer.zoom);
    context.drawImage(
      background.canvas,
      source.x,
      source.y,
      source.width,
      source.height,
      0,
      0,
      width,
      height,
    );
  } else if (renderer.kind === 'flatBanner') {
    const rect = getBannerImageRect(width, height, renderer.sizePct, renderer.posYPct);
    context.drawImage(background.canvas, rect.x, rect.y, rect.width, rect.height);
  } else {
    drawWarpedImage(
      context,
      background.backdropCanvas,
      getWarpGrid(
        renderer.camera,
        getFrameAspectRatio(variant.frame, browserWidth),
        renderer.screenWindow,
      ),
      width,
      height,
    );
  }

  if (!avatar || variant.avatarLayer === 'none') {
    return;
  }
  if (variant.avatarLayer === 'headshot') {
    // The headshot thumbnail uses the same camera and framing as the warp.
    context.drawImage(avatar.headshot, 0, 0, width, height);
    return;
  }
  let avatarCameraId: keyof typeof CAMERA_PRESETS | undefined;
  let screenWindow: ScreenWindow | undefined;
  if (renderer.kind === 'warp') {
    avatarCameraId = renderer.camera;
    screenWindow = renderer.screenWindow;
  } else if (renderer.kind === 'flatBanner') {
    avatarCameraId = renderer.avatarCamera;
  }
  if (avatarCameraId) {
    const camera = CAMERA_PRESETS[avatarCameraId];
    const aspectRatio = getFrameAspectRatio(variant.frame, browserWidth);
    const [feetX, feetY] = projectToFrame(camera, aspectRatio, [0, 0, 0], screenWindow);
    const [, headY] = projectToFrame(
      camera,
      aspectRatio,
      [0, DEFAULT_AVATAR.height, 0],
      screenWindow,
    );
    drawFullBodyAvatar(context, avatar, feetX * width, headY * height, feetY * height);
    return;
  }
  // web-frontend profilePlatform: the square thumbnail is `object-fit: contain` in a box as tall as
  // the banner, centered, keeping the thumbnail's own framing.
  context.drawImage(avatar.fullBody, (width - height) / 2, 0, height, height);
};
