/**
 * Geometry of the 3D backdrop ("cyclorama") that avatar thumbnails render background images onto.
 *
 * Extracted from `content/models/Thumbnails/AvatarCyclorama.rbxl` (game-engine), whose
 * `texture_mesh` part (mesh asset 125888433224602) carries the uploaded image. Re-extract these
 * values if the backdrop model or mesh changes.
 *
 * Units are studs in Roblox world space: Y is up, the avatar stands at the origin facing -Z, and
 * the backdrop wall is behind it at +Z.
 */

export type Vec3 = readonly [number, number, number];

/** Size of an uploaded avatar background image, in pixels. */
export const BACKGROUND_IMAGE_WIDTH = 2560;
export const BACKGROUND_IMAGE_HEIGHT = 1440;

/**
 * The image is mapped onto the mesh as a projection from this camera: seen from here, the
 * backdrop shows the uploaded image exactly as authored (pinhole fit to the mesh UVs, 0 px error).
 */
export const DESIGN_CAMERA = {
  position: [0.0239, 5.1295, -20] as Vec3,
  focalLengthPx: 1982.37,
  principalPointPx: [BACKGROUND_IMAGE_WIDTH / 2, BACKGROUND_IMAGE_HEIGHT / 2] as const,
} as const;

/** The backdrop is a single profile extruded along X between these bounds. */
export const CYCLORAMA_X_MIN = -19.554;
export const CYCLORAMA_X_MAX = 19.602;

/**
 * Cross-section of the backdrop as `[y, z]` points, from the top of the wall down the curve and
 * forward along the floor.
 */
export const CYCLORAMA_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [16.149, 10.32],
  [9.012, 10.32],
  [8.52, 10.32],
  [8.028, 10.317],
  [7.537, 10.309],
  [7.045, 10.292],
  [6.555, 10.265],
  [6.065, 10.224],
  [5.577, 10.165],
  [5.092, 10.085],
  [4.611, 9.981],
  [4.138, 9.849],
  [3.674, 9.685],
  [3.224, 9.487],
  [2.792, 9.252],
  [2.384, 8.979],
  [2.003, 8.667],
  [1.656, 8.32],
  [1.344, 7.939],
  [1.071, 7.531],
  [0.836, 7.099],
  [0.638, 6.649],
  [0.474, 6.185],
  [0.342, 5.712],
  [0.238, 5.231],
  [0.158, 4.746],
  [0.099, 4.258],
  [0.058, 3.768],
  [0.031, 3.278],
  [0.014, 2.786],
  [0.006, 2.295],
  [0.003, 1.803],
  [0.003, 1.311],
  [0.003, 0.779],
  [0.003, 0.247],
  [0.003, -0.369],
  [0.003, -0.986],
  [0.003, -1.602],
  [0.003, -2.219],
  [0.003, -2.835],
  [0.003, -3.452],
  [0.003, -4.068],
  [0.003, -4.685],
  [0.003, -5.301],
  [0.003, -5.918],
];

/** `texture_mesh` is slightly transparent, so the fill color shows through it a little. */
export const TEXTURE_MESH_OPACITY = 0.95;
