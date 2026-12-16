import type { CameraPreset } from './cameraPresets';
import type { Vec3 } from './cycloramaGeometry';
import {
  CYCLORAMA_PROFILE,
  CYCLORAMA_X_MAX,
  CYCLORAMA_X_MIN,
  DESIGN_CAMERA,
} from './cycloramaGeometry';

export type Point2 = readonly [number, number];

/**
 * Source-image pixel for each vertex of a `cols` x `rows` grid laid over the output frame, in
 * row-major order (`(cols + 1) * (rows + 1)` entries). `null` where the view ray misses the
 * textured backdrop, which renders as the fill color.
 */
export type WarpGrid = {
  cols: number;
  rows: number;
  points: ReadonlyArray<Point2 | null>;
};

const EPSILON = 1e-9;

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * Part of a screen the camera frames in full, for surfaces where UI covers the rest: the frame
 * shows rows `top` to `bottom` (fractions from the top) and the centered columns that fit the
 * frame's aspect ratio.
 */
export type ScreenWindow = {
  screenAspectRatio: number;
  top: number;
  bottom: number;
};

type CameraBasis = {
  origin: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  halfHeight: number;
  halfWidth: number;
  /** Screen columns and rows the frame covers, as fractions from the top-left corner. */
  left: number;
  width: number;
  top: number;
  height: number;
};

const getCameraBasis = (
  camera: CameraPreset,
  aspectRatio: number,
  screenWindow?: ScreenWindow,
): CameraBasis => {
  const forward = normalize(subtract(camera.lookAt, camera.position));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const halfHeight = Math.tan((camera.verticalFovDeg * Math.PI) / 360);
  const top = screenWindow?.top ?? 0;
  const height = screenWindow ? screenWindow.bottom - screenWindow.top : 1;
  const width = screenWindow ? (aspectRatio * height) / screenWindow.screenAspectRatio : 1;
  return {
    origin: camera.position,
    forward,
    right,
    up,
    halfHeight,
    halfWidth: halfHeight * (screenWindow?.screenAspectRatio ?? aspectRatio),
    left: (1 - width) / 2,
    width,
    top,
    height,
  };
};

/** Nearest intersection of a ray with the extruded backdrop profile, or null if it misses. */
export const intersectCyclorama = (origin: Vec3, direction: Vec3): Vec3 | null => {
  let nearestT = Number.POSITIVE_INFINITY;
  for (let i = 0; i < CYCLORAMA_PROFILE.length - 1; i += 1) {
    const [y1, z1] = CYCLORAMA_PROFILE[i];
    const [y2, z2] = CYCLORAMA_PROFILE[i + 1];
    const edgeY = y2 - y1;
    const edgeZ = z2 - z1;
    const denominator = direction[1] * edgeZ - direction[2] * edgeY;
    if (Math.abs(denominator) >= EPSILON) {
      const t = ((y1 - origin[1]) * edgeZ - (z1 - origin[2]) * edgeY) / denominator;
      const s =
        Math.abs(edgeY) > Math.abs(edgeZ)
          ? (origin[1] + t * direction[1] - y1) / edgeY
          : (origin[2] + t * direction[2] - z1) / edgeZ;
      const x = origin[0] + t * direction[0];
      if (
        t > EPSILON &&
        t < nearestT &&
        s >= -1e-6 &&
        s <= 1 + 1e-6 &&
        x >= CYCLORAMA_X_MIN &&
        x <= CYCLORAMA_X_MAX
      ) {
        nearestT = t;
      }
    }
  }
  if (!Number.isFinite(nearestT)) {
    return null;
  }
  return [
    origin[0] + nearestT * direction[0],
    origin[1] + nearestT * direction[1],
    origin[2] + nearestT * direction[2],
  ];
};

/** Source-image pixel that the backdrop shows at a world-space point. */
export const projectToSource = (point: Vec3): Point2 => {
  const [cameraX, cameraY, cameraZ] = DESIGN_CAMERA.position;
  const [principalX, principalY] = DESIGN_CAMERA.principalPointPx;
  const depth = point[2] - cameraZ;
  return [
    principalX - (DESIGN_CAMERA.focalLengthPx * (point[0] - cameraX)) / depth,
    principalY - (DESIGN_CAMERA.focalLengthPx * (point[1] - cameraY)) / depth,
  ];
};

const getRayDirection = (basis: CameraBasis, frameX: number, frameY: number): Vec3 => {
  const screenX = ((basis.left + frameX * basis.width) * 2 - 1) * basis.halfWidth;
  const screenY = (1 - (basis.top + frameY * basis.height) * 2) * basis.halfHeight;
  return normalize([
    basis.forward[0] + screenX * basis.right[0] + screenY * basis.up[0],
    basis.forward[1] + screenX * basis.right[1] + screenY * basis.up[1],
    basis.forward[2] + screenX * basis.right[2] + screenY * basis.up[2],
  ]);
};

/** Source-image pixel visible at a frame position (fractions from the top-left corner). */
export const sampleFrame = (
  camera: CameraPreset,
  aspectRatio: number,
  frameX: number,
  frameY: number,
  screenWindow?: ScreenWindow,
): Point2 | null => {
  const basis = getCameraBasis(camera, aspectRatio, screenWindow);
  const hit = intersectCyclorama(basis.origin, getRayDirection(basis, frameX, frameY));
  return hit ? projectToSource(hit) : null;
};

export const computeWarpGrid = (
  camera: CameraPreset,
  aspectRatio: number,
  cols: number,
  rows: number,
  screenWindow?: ScreenWindow,
): WarpGrid => {
  const basis = getCameraBasis(camera, aspectRatio, screenWindow);
  const points: Array<Point2 | null> = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let col = 0; col <= cols; col += 1) {
      const hit = intersectCyclorama(basis.origin, getRayDirection(basis, col / cols, row / rows));
      points.push(hit ? projectToSource(hit) : null);
    }
  }
  return { cols, rows, points };
};

/** Where a world-space point lands in the frame, as fractions from the top-left corner. */
export const projectToFrame = (
  camera: CameraPreset,
  aspectRatio: number,
  point: Vec3,
  screenWindow?: ScreenWindow,
): Point2 => {
  const basis = getCameraBasis(camera, aspectRatio, screenWindow);
  const offset = subtract(point, basis.origin);
  const depth = dot(offset, basis.forward);
  const screenX = (dot(offset, basis.right) / depth / basis.halfWidth + 1) / 2;
  const screenY = (1 - dot(offset, basis.up) / depth / basis.halfHeight) / 2;
  return [(screenX - basis.left) / basis.width, (screenY - basis.top) / basis.height];
};

/** Bounding box of the source pixels a grid samples, or null if every ray misses. */
export const getSourceBounds = (
  grid: WarpGrid,
): { minX: number; minY: number; maxX: number; maxY: number } | null => {
  let bounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  grid.points.forEach((point) => {
    if (point === null) {
      return;
    }
    const [x, y] = point;
    bounds = bounds
      ? {
          minX: Math.min(bounds.minX, x),
          minY: Math.min(bounds.minY, y),
          maxX: Math.max(bounds.maxX, x),
          maxY: Math.max(bounds.maxY, y),
        }
      : { minX: x, minY: y, maxX: x, maxY: y };
  });
  return bounds;
};
