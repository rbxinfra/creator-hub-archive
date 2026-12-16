import { BACKGROUND_IMAGE_HEIGHT, BACKGROUND_IMAGE_WIDTH } from '../geometry/cycloramaGeometry';

export type Rect = { x: number; y: number; width: number; height: number };

const imageAspectRatio = BACKGROUND_IMAGE_WIDTH / BACKGROUND_IMAGE_HEIGHT;

/**
 * Source region shown by a centered "cover" crop at `zoom`, as in the marketplace tile renderer
 * (rcc-jobs-lua-scripts `thumbnails/Background.lua`, `zoomMultiplier`).
 */
export const getCoverCropSource = (frameAspectRatio: number, zoom: number): Rect => {
  const coverWidth =
    frameAspectRatio >= imageAspectRatio
      ? BACKGROUND_IMAGE_WIDTH
      : BACKGROUND_IMAGE_HEIGHT * frameAspectRatio;
  const width = coverWidth / zoom;
  const height = width / frameAspectRatio;
  return {
    x: (BACKGROUND_IMAGE_WIDTH - width) / 2,
    y: (BACKGROUND_IMAGE_HEIGHT - height) / 2,
    width,
    height,
  };
};

/**
 * Where the image is drawn inside a banner frame for CSS `background-size: auto {sizePct}%` and
 * `background-position: center {posYPct}%`, as on the web profile header.
 */
export const getBannerImageRect = (
  frameWidth: number,
  frameHeight: number,
  sizePct: number,
  posYPct: number,
): Rect => {
  const height = (frameHeight * sizePct) / 100;
  const width = height * imageAspectRatio;
  return {
    x: (frameWidth - width) / 2,
    y: ((frameHeight - height) * posYPct) / 100,
    width,
    height,
  };
};
