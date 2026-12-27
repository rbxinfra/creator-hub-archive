/**
 * Composite-aware carrier for the runtime overlay. The decoder reads the same lanes and
 * block map.
 *
 * The runtime draws the carrier at a small opacity over a backdrop whose luma it knows, and
 * the browser blends it in 8 bits (see `compositor.ts`). The Koch-Zhao embed is additive, so
 * the watermark is a real-valued delta field. This module chooses the 8-bit
 * composite delta for each pixel and then solves for the carrier value that lands on it:
 *
 *   - Light backdrops cannot get brighter on a white card, so the positive half of the field
 *     used to clip away. We shift the whole field down (DC) until 99% of it is representable,
 *     fading the shift in over `dcRampPx` pixels from the edge so the card shows no tint step.
 *   - Dark backdrops can only go one level darker at low opacity. We clip the field to
 *     +/-`darkMaxLevel` levels (2 by default), which removes the 3-level "snow" peaks of the
 *     production carrier.
 *   - Floyd-Steinberg error diffusion spreads the sub-level rounding error to high
 *     frequencies instead of letting plain rounding create a dead zone and random speckle.
 *
 * The carrier only lands on the intended levels where the backdrop equals `backdropLuma`.
 * Chart pixels far from the backdrop get roughly the intended delta plus a constant tint, as
 * with the old carrier.
 */

import { bitSlotForBlock } from './blockMap';
import { CHANNEL_BIT_LENGTH } from './channelCodec';
import { MAX_8_BIT_CHANNEL, RGBA_BYTES_PER_PIXEL, type ImageLike } from './color';
import { compositeChannel } from './compositor';
import { idct8x8, DCT_BLOCK_SIZE } from './dct';
import { DEFAULT_PAIRS } from './lanes';

export type CompositeCarrierOptions = {
  /** Koch-Zhao pair gap in carrier units. */
  strength: number;
  /** Measured backdrop luma, 0..255, unbucketed. */
  backdropLuma: number;
  /** CSS opacity the runtime draws the carrier at. */
  opacity: number;
  /** Below this luma the carrier is limited to +/-`darkMaxLevel` levels. Default 96. */
  darkLumaThreshold?: number;
  /** Largest level change on a dark backdrop. Default 2. */
  darkMaxLevel?: number;
  /** Pixels over which the light-mode DC shift fades in from each edge. Default 32. */
  dcRampPx?: number;
};

/** One DCT block covers twice its side length in the original image after the Haar transform. */
export function countCarrierBlocks(size: number): number {
  return Math.floor(size / (2 * DCT_BLOCK_SIZE));
}

/** Whether the full blocks have at least one lane slot per channel bit. */
export function hasEnoughCarrierSlots(width: number, height: number): boolean {
  return (
    countCarrierBlocks(width) * countCarrierBlocks(height) * DEFAULT_PAIRS.length >=
    CHANNEL_BIT_LENGTH
  );
}

/**
 * Real-valued watermark field on a zero host, in carrier units (one plane, row-major). The
 * decoder's pairs read it the same way wherever it is added.
 */
export function watermarkField(
  width: number,
  height: number,
  bits: Uint8Array,
  strength: number,
): Float64Array {
  const steps = watermarkFieldSteps(width, height, bits, strength);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) {
      return step.value;
    }
  }
}

function* watermarkFieldSteps(
  width: number,
  height: number,
  bits: Uint8Array,
  strength: number,
): Generator<void, Float64Array> {
  if (!hasEnoughCarrierSlots(width, height)) {
    throw new Error(`buildCompositeCarrier: image too small (${width}x${height})`);
  }
  const out = new Float64Array(width * height);
  const blocksX = countCarrierBlocks(width);
  const blocksY = countCarrierBlocks(height);

  // Four one-bit lanes give just 16 possible blocks at a given strength.
  // Transform each pattern once, then copy its pixels wherever it appears.
  const patterns = Array.from({ length: 1 << DEFAULT_PAIRS.length }, (_, pattern) => {
    const coef = new Float64Array(DCT_BLOCK_SIZE * DCT_BLOCK_SIZE);
    const pixels = new Float64Array(DCT_BLOCK_SIZE * DCT_BLOCK_SIZE);
    for (const [lane, pair] of DEFAULT_PAIRS.entries()) {
      const sign = (pattern & (1 << lane)) === 0 ? -1 : 1;
      const half = (strength * (pair.weight ?? 1)) / 2;
      coef[pair.v1 * DCT_BLOCK_SIZE + pair.u1] += sign * half;
      coef[pair.v2 * DCT_BLOCK_SIZE + pair.u2] -= sign * half;
    }
    idct8x8(coef, pixels);
    return pixels;
  });

  for (let by = 0; by < blocksY; by += 1) {
    for (let bx = 0; bx < blocksX; bx += 1) {
      let pattern = 0;
      for (let lane = 0; lane < DEFAULT_PAIRS.length; lane += 1) {
        if (bits[bitSlotForBlock(bx, by, lane)] === 1) {
          pattern |= 1 << lane;
        }
      }
      const pixels = patterns[pattern];
      for (let y = 0; y < DCT_BLOCK_SIZE; y += 1) {
        for (let x = 0; x < DCT_BLOCK_SIZE; x += 1) {
          // Inverse Haar with zero detail coefficients repeats LL / 2 over a 2x2 pixel block.
          const value = pixels[y * DCT_BLOCK_SIZE + x] * 0.5;
          const row = 2 * (by * DCT_BLOCK_SIZE + y);
          const column = 2 * (bx * DCT_BLOCK_SIZE + x);
          const i = row * width + column;
          out[i] = value;
          out[i + 1] = value;
          out[i + width] = value;
          out[i + width + 1] = value;
        }
      }
    }
    yield;
  }
  return out;
}

/** Serpentine Floyd-Steinberg quantisation. Mutates `e` (already inside [dmin, dmax]). */
function* errorDiffuse(
  e: Float64Array,
  width: number,
  height: number,
  dmin: number,
  dmax: number,
): Generator<void, Int16Array> {
  // At high opacity a blended channel can differ from the backdrop by up to 255 levels.
  const d = new Int16Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const ltr = y % 2 === 0;
    const dx = ltr ? 1 : -1;
    for (let k = 0; k < width; k += 1) {
      const x = ltr ? k : width - 1 - k;
      const i = y * width + x;
      const v = Math.max(dmin, Math.min(dmax, Math.round(e[i])));
      d[i] = v;
      const err = e[i] - v;
      const fwd = x + dx >= 0 && x + dx < width;
      const back = x - dx >= 0 && x - dx < width;
      if (fwd) {
        e[i + dx] += (err * 7) / 16;
      }
      if (y + 1 < height) {
        if (back) {
          e[i + width - dx] += (err * 3) / 16;
        }
        e[i + width] += (err * 5) / 16;
        if (fwd) {
          e[i + width + dx] += err / 16;
        }
      }
    }
    yield;
  }
  return d;
}

const PERCENTILE_BINS = 4096;
export const DEFAULT_DARK_LUMA_THRESHOLD = 96;
/** Fade the light-backdrop shift in from the edges to avoid an abrupt tint boundary. */
const DEFAULT_DC_RAMP_PX = 32;
/** Limit how much the watermark can visibly change a dark backdrop. */
export const DEFAULT_DARK_MAX_LEVEL = 2;
/** The field's extremes are read at these percentiles so a few outliers don't set the DC shift. */
const FIELD_LOW_PERCENTILE = 0.01;
const FIELD_HIGH_PERCENTILE = 0.99;
/** How far past a reachable level the field may stray before the DC shift moves it back. */
const LEVEL_TOLERANCE = 0.5;

/** Read both percentiles from the same fixed-bin histogram. */
function* fieldPercentiles(
  values: Float64Array,
  width: number,
): Generator<void, { lo: number; hi: number }> {
  let min = Infinity;
  let max = -Infinity;
  for (let row = 0; row < values.length; row += width) {
    for (let i = row; i < row + width; i += 1) {
      min = Math.min(min, values[i]);
      max = Math.max(max, values[i]);
    }
    yield;
  }
  if (!(max > min)) {
    return { lo: min, hi: min };
  }
  const scale = (PERCENTILE_BINS - 1) / (max - min);
  const counts = new Uint32Array(PERCENTILE_BINS);
  for (let row = 0; row < values.length; row += width) {
    for (let i = row; i < row + width; i += 1) {
      counts[Math.floor((values[i] - min) * scale)] += 1;
    }
    yield;
  }
  const lowRank = Math.floor(values.length * FIELD_LOW_PERCENTILE);
  const highRank = Math.floor(values.length * FIELD_HIGH_PERCENTILE);
  let seen = 0;
  let lo: number | undefined;
  for (let bin = 0; bin < PERCENTILE_BINS; bin += 1) {
    seen += counts[bin];
    if (seen > lowRank) {
      lo ??= min + bin / scale;
    }
    if (seen > highRank) {
      return { lo: lo ?? max, hi: min + bin / scale };
    }
  }
  return { lo: lo ?? max, hi: max };
}

export function buildCompositeCarrier(
  width: number,
  height: number,
  channelBits: Uint8Array,
  options: CompositeCarrierOptions,
): ImageLike {
  const steps = compositeCarrierSteps(width, height, channelBits, options);
  for (let step = steps.next(); ; step = steps.next()) {
    if (step.done) {
      return step.value;
    }
  }
}

/** Same carrier as the synchronous builder, with checkpoints between rows. */
export function* compositeCarrierSteps(
  width: number,
  height: number,
  channelBits: Uint8Array,
  options: CompositeCarrierOptions,
): Generator<void, ImageLike> {
  if (channelBits.length !== CHANNEL_BIT_LENGTH) {
    throw new Error(
      `buildCompositeCarrier: expected ${CHANNEL_BIT_LENGTH}-bit channel payload, got ${channelBits.length}`,
    );
  }
  const op = options.opacity;
  const b = Math.max(0, Math.min(MAX_8_BIT_CHANNEL, Math.round(options.backdropLuma)));
  const dark = b < (options.darkLumaThreshold ?? DEFAULT_DARK_LUMA_THRESHOLD);
  const rampPx = options.dcRampPx ?? DEFAULT_DC_RAMP_PX;
  const darkMaxLevel = options.darkMaxLevel ?? DEFAULT_DARK_MAX_LEVEL;
  // The levels the blend can reach from this backdrop.
  const dmin = Math.max(compositeChannel(0, b, op) - b, dark ? -darkMaxLevel : -Infinity);
  const dmax = Math.min(
    compositeChannel(MAX_8_BIT_CHANNEL, b, op) - b,
    dark ? darkMaxLevel : Infinity,
  );

  const t = yield* watermarkFieldSteps(width, height, channelBits, options.strength);
  for (let row = 0; row < t.length; row += width) {
    for (let i = row; i < row + width; i += 1) {
      t[i] *= op;
    }
    yield;
  }

  let dc = 0;
  if (!dark) {
    const { lo, hi } = yield* fieldPercentiles(t, width);
    if (hi > dmax + LEVEL_TOLERANCE) {
      dc = Math.min(hi - dmax - LEVEL_TOLERANCE, lo - dmin);
    } else if (lo < dmin - LEVEL_TOLERANCE) {
      dc = Math.max(lo - dmin + LEVEL_TOLERANCE, hi - dmax);
    }
  }
  if (dc === 0) {
    for (let row = 0; row < t.length; row += width) {
      for (let i = row; i < row + width; i += 1) {
        t[i] = Math.max(dmin, Math.min(dmax, t[i]));
      }
      yield;
    }
  } else {
    // Pixels at the same distance from an edge share a DC shift.
    const maxEdge = Math.floor((Math.min(width, height) - 1) / 2);
    const shiftByEdge = Float64Array.from({ length: maxEdge + 1 }, (_, edge) => {
      const r = rampPx > 0 ? Math.min(1, edge / rampPx) : 1;
      return dc * (0.5 - 0.5 * Math.cos(Math.PI * r));
    });
    for (let y = 0; y < height; y += 1) {
      const verticalEdge = Math.min(y, height - 1 - y);
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x;
        const edge = Math.min(x, width - 1 - x, verticalEdge);
        t[i] = Math.max(dmin, Math.min(dmax, t[i] - shiftByEdge[edge]));
      }
      yield;
    }
  }
  const d = yield* errorDiffuse(t, width, height, dmin, dmax);

  // Carrier value per delta: of the values that land on b + d, the one nearest b + d/op.
  const carrierFor = new Uint8Array(MAX_8_BIT_CHANNEL + 1).fill(b);
  for (let level = dmin; level <= dmax; level += 1) {
    const wanted = b + level / op;
    let best = -1;
    for (let c = 0; c <= MAX_8_BIT_CHANNEL; c += 1) {
      const closer = best < 0 || Math.abs(c - wanted) < Math.abs(best - wanted);
      if (closer && compositeChannel(c, b, op) === b + level) {
        best = c;
      }
    }
    carrierFor[b + level] = best < 0 ? b : best;
  }
  const data = new Uint8ClampedArray(width * height * RGBA_BYTES_PER_PIXEL);
  for (let row = 0; row < d.length; row += width) {
    for (let i = row; i < row + width; i += 1) {
      const c = carrierFor[b + d[i]];
      const pixelOffset = i * RGBA_BYTES_PER_PIXEL;
      data[pixelOffset] = c;
      data[pixelOffset + 1] = c;
      data[pixelOffset + 2] = c;
      data[pixelOffset + 3] = MAX_8_BIT_CHANNEL;
    }
    yield;
  }
  return { width, height, data };
}
