export type Rgb = readonly [number, number, number];

/** Bounds of the visible content in an image, as fractions of its width and height. */
export type ContentBounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

const CHANNELS = 4;

/**
 * Average color of the 1px image border, which the backend stores as the background's fill
 * color. Mirrors `ImageConverter.ComputeEdgeColor` (assets-management) with its default
 * thickness; keep the two in sync.
 */
export const computeEdgeColor = (pixels: Uint8ClampedArray, width: number, height: number): Rgb => {
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  const sample = (x: number, y: number) => {
    const offset = (y * width + x) * CHANNELS;
    if (pixels[offset + 3] === 0) {
      return;
    }
    red += pixels[offset];
    green += pixels[offset + 1];
    blue += pixels[offset + 2];
    count += 1;
  };
  for (let x = 0; x < width; x += 1) {
    sample(x, 0);
    if (height > 1) {
      sample(x, height - 1);
    }
  }
  for (let y = 1; y < height - 1; y += 1) {
    sample(0, y);
    if (width > 1) {
      sample(width - 1, y);
    }
  }
  if (count === 0) {
    return [0, 0, 0];
  }
  return [Math.round(red / count), Math.round(green / count), Math.round(blue / count)];
};

export const toCssColor = ([red, green, blue]: Rgb) => `rgb(${red}, ${green}, ${blue})`;

/**
 * Copies a grayscale mask into the alpha channel of `target`, the way the upload pipeline applies
 * its edge-fade mask (`CompositeOperator.CopyAlpha`). Both arrays must be the same size.
 */
export const applyGrayscaleMask = (target: Uint8ClampedArray, mask: Uint8ClampedArray) => {
  for (let offset = 0; offset < target.length; offset += CHANNELS) {
    target[offset + 3] = mask[offset];
  }
};
