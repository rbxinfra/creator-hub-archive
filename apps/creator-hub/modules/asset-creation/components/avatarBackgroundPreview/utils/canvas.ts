import { TEXTURE_MESH_OPACITY } from '../geometry/cycloramaGeometry';
import type { Point2, WarpGrid } from '../geometry/warp';
import type { Rgb } from './pixels';
import { applyGrayscaleMask, computeEdgeColor, toCssColor } from './pixels';

export const loadImage = async (src: string): Promise<HTMLImageElement> => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const getContext = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Canvas 2D context is unavailable');
  }
  return context;
};

export type PreparedBackground = {
  /** The uploaded image with the edge-fade mask applied to its alpha channel. */
  canvas: HTMLCanvasElement;
  /**
   * Opaque image as the 3D backdrop shows it: the masked image at the texture mesh's opacity over
   * the fill-colored shell. Warping needs an opaque source because its triangles overlap.
   */
  backdropCanvas: HTMLCanvasElement;
  /** Fill color the backend derives from the image border. */
  edgeColor: Rgb;
};

export const prepareBackground = (
  image: HTMLImageElement,
  mask: HTMLImageElement | null,
): PreparedBackground => {
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = createCanvas(width, height);
  const context = getContext(canvas);
  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, width, height);
  const edgeColor = computeEdgeColor(imageData.data, width, height);
  if (mask) {
    const maskContext = getContext(createCanvas(width, height));
    maskContext.drawImage(mask, 0, 0, width, height);
    applyGrayscaleMask(imageData.data, maskContext.getImageData(0, 0, width, height).data);
    context.putImageData(imageData, 0, 0);
  }

  const backdropCanvas = createCanvas(width, height);
  const backdropContext = getContext(backdropCanvas);
  backdropContext.fillStyle = toCssColor(edgeColor);
  backdropContext.fillRect(0, 0, width, height);
  backdropContext.globalAlpha = TEXTURE_MESH_OPACITY;
  backdropContext.drawImage(canvas, 0, 0);
  return { canvas, backdropCanvas, edgeColor };
};

// Pushes each destination vertex slightly away from the triangle's centroid so neighboring
// triangles overlap and anti-aliased edges don't leave hairline seams.
const SEAM_OVERLAP_PX = 1;

const expandTriangle = ([p0, p1, p2]: readonly [Point2, Point2, Point2]): [
  Point2,
  Point2,
  Point2,
] => {
  const centerX = (p0[0] + p1[0] + p2[0]) / 3;
  const centerY = (p0[1] + p1[1] + p2[1]) / 3;
  const expand = ([x, y]: Point2): Point2 => {
    const dx = x - centerX;
    const dy = y - centerY;
    const length = Math.hypot(dx, dy) || 1;
    return [x + (dx / length) * SEAM_OVERLAP_PX, y + (dy / length) * SEAM_OVERLAP_PX];
  };
  return [expand(p0), expand(p1), expand(p2)];
};

const drawTriangle = (
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  [s0, s1, s2]: readonly [Point2, Point2, Point2],
  [d0, d1, d2]: readonly [Point2, Point2, Point2],
) => {
  const denominator = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  if (Math.abs(denominator) < 1e-9) {
    return;
  }
  // Affine transform that maps the source triangle onto the destination triangle.
  const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / denominator;
  const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / denominator;
  const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / denominator;
  const d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / denominator;
  const e = d0[0] - a * s0[0] - c * s0[1];
  const f = d0[1] - b * s0[0] - d * s0[1];

  const [e0, e1, e2] = expandTriangle([d0, d1, d2]);
  context.save();
  context.beginPath();
  context.moveTo(e0[0], e0[1]);
  context.lineTo(e1[0], e1[1]);
  context.lineTo(e2[0], e2[1]);
  context.closePath();
  context.clip();
  context.transform(a, b, c, d, e, f);
  const margin = 2;
  const minX = Math.floor(Math.min(s0[0], s1[0], s2[0]) - margin);
  const minY = Math.floor(Math.min(s0[1], s1[1], s2[1]) - margin);
  const maxX = Math.ceil(Math.max(s0[0], s1[0], s2[0]) + margin);
  const maxY = Math.ceil(Math.max(s0[1], s1[1], s2[1]) + margin);
  context.drawImage(
    source,
    minX,
    minY,
    maxX - minX,
    maxY - minY,
    minX,
    minY,
    maxX - minX,
    maxY - minY,
  );
  context.restore();
};

/** Draws `source` into a `width` x `height` frame, warped through the grid's source samples. */
export const drawWarpedImage = (
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  grid: WarpGrid,
  width: number,
  height: number,
) => {
  const { cols, rows, points } = grid;
  const at = (col: number, row: number) => points[row * (cols + 1) + col];
  const destination = (col: number, row: number): Point2 => [
    (col / cols) * width,
    (row / rows) * height,
  ];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const topLeft = at(col, row);
      const topRight = at(col + 1, row);
      const bottomLeft = at(col, row + 1);
      const bottomRight = at(col + 1, row + 1);
      if (topLeft && topRight && bottomLeft) {
        drawTriangle(
          context,
          source,
          [topLeft, topRight, bottomLeft],
          [destination(col, row), destination(col + 1, row), destination(col, row + 1)],
        );
      }
      if (topRight && bottomRight && bottomLeft) {
        drawTriangle(
          context,
          source,
          [topRight, bottomRight, bottomLeft],
          [destination(col + 1, row), destination(col + 1, row + 1), destination(col, row + 1)],
        );
      }
    }
  }
};
