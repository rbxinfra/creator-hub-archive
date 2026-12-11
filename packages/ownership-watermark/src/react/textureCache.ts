/**
 * In-memory cache for watermark carrier bitmaps.
 *
 * Why cache:
 *   - Building a carrier takes work proportional to the bitmap size. Cache
 *     hits reuse existing work; cold builds run serially and yield between
 *     short slices so the browser can paint and handle input.
 *   - Keyed by attribution bits, size, backdrop luma, opacity and carrier tuning so
 *     multiple chart cards at the same effective size share the carrier. The
 *     composite carrier (core/compositeCarrier.ts) lands the 8-bit result of
 *     the browser's blend on chosen levels, so it needs the exact backdrop
 *     luma and the opacity the carrier is drawn at. Luma is not bucketed.
 *
 * Why per-card size rather than a fixed 256x256 tile:
 *   - CSS `background-repeat: repeat` would cross tile boundaries, and
 *     the DCT block mapping is NOT tile-periodic (see blockMap.ts). With
 *     tiling, the decoder scrambles votes across bit slots and CRC fails
 *     on real screenshots -- this was the "No watermark recovered" bug
 *     devrels saw after we wired the watermark into production chart
 *     cards.
 *   - Generating at the element's exact device-pixel size and blitting it
 *     1:1 via a `<canvas>` (see OwnershipWatermark.tsx) means the decoder
 *     sees exactly one embed filling the captured region with no CSS-space
 *     resampling to smear the DCT coefficients.
 *
 * Why return raw ImageData rather than a PNG data URL:
 *   - PNG encode + decode adds ~5-15ms per cache miss for no benefit: the
 *     consumer is a `<canvas>` whose `putImageData` takes the raw buffer.
 *   - Skipping `canvas.toDataURL('image/png')` also avoids a layer of
 *     browser-side image-decode caching that was making it hard to reason
 *     about staleness during the DPR/blend-mode investigations.
 *
 * Why not IndexedDB:
 *   - Carrier slices let the browser remain responsive even for cold sizes.
 *   - Keeping the cache in-process lets us invalidate cleanly during tests
 *     without worrying about stale persisted entries.
 *
 * This module is SSR-safe: the carrier data is still plain JS.
 */

import { encodeChannelBits, encodePayload, MIN_EMBED_SIZE, type OwnershipPayload } from '../core';
import { MAX_8_BIT_CHANNEL } from '../core/color';
import {
  compositeCarrierSteps,
  countCarrierBlocks,
  DEFAULT_DARK_LUMA_THRESHOLD,
  DEFAULT_DARK_MAX_LEVEL,
  hasEnoughCarrierSlots,
} from '../core/compositeCarrier';

export type CarrierKey = {
  payload: OwnershipPayload;
  width: number;
  height: number;
  hostLuma?: number;
  /** Ratio of device pixels to CSS pixels. Omit for standard carrier tuning. */
  devicePixelRatio?: number;
  /** CSS opacity the carrier is drawn at. Defaults to `DEFAULT_CARRIER_OPACITY`. */
  opacity?: number;
};

/** Shape-compatible with the DOM `ImageData`, but a plain JS object. */
export type CarrierImageData = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

/**
 * Alpha used to composite the carrier canvas over the chart card backdrop.
 *
 * Tuning: this is the main visibility knob. Signal amplitude at the pixel
 * plane is `carrier_pixel_delta * opacity`, so dropping this without
 * retuning the baked carrier strength reduces both visibility and decoder
 * margin linearly. The runtime budget is guarded end-to-end by
 * `blendCompositing.test.ts`, which exercises pure-white and dark backdrops
 * under JPEG Q=80 and Q=60 re-encodes -- whichever value lives
 * here MUST also match `RUNTIME_OPACITY` in that test so the CRC-survival
 * guards stay honest.
 *
 * Empirical floor: with four 0.5-weight signalling lanes, 0.025 keeps the
 * 85%-crop + JPEG runtime canaries alive while lowering the per-lane amplitude
 * that makes flat-background carrier texture visible. Lower values still
 * decode full-frame screenshots, but partial plot-area screenshots fall off
 * sharply.
 */
export const DEFAULT_CARRIER_OPACITY = 0.025;

/**
 * Strengths of the carrier's Koch-Zhao pair gap. The composite carrier decodes
 * about as many simulated scenarios at 780 on light cards as the earlier flat-host
 * carrier did at 1300, so light is 0.6 of that. Dark is 0.7 of 1200: the
 * flat-host carrier's 1000, plus the headroom of the dark cap of two levels
 * (that carrier reached three). At 840 the carrier decodes JPEG Q60 on dark
 * cards as well as the flat-host carrier did, while changing pixels by at
 * most two levels.
 */
const LIGHT_CARRIER_STRENGTH = 780;
const DARK_CARRIER_STRENGTH = 840;
const HIDPI_LIGHT_CARRIER_STRENGTH = 740;
const HIDPI_DARK_CARRIER_STRENGTH = 1200;
const HIDPI_DARK_MAX_LEVEL = 1;
const MIN_HIDPI_RATIO = 1.5;
// A 320x240 CSS-pixel card at 2x has 40x30 blocks, enough to use the fainter carrier.
const MIN_HIDPI_BLOCKS = 1200;

/**
 * Fallback "host" luminance for the carrier when the caller has not
 * measured the actual backdrop. The value uses the same 8-bit range as
 * `hostLuma` inputs: 0 is black, 255 is white. Callers that can measure the
 * real backdrop luma (see `OwnershipWatermark`) should pass it in so the
 * carrier is built for the card it is drawn on.
 */
export const DEFAULT_CARRIER_HOST_LUMA = 128;

export function resolveWatermarkStrength(hostLuma: number | null | undefined): number {
  const luma = hostLuma ?? DEFAULT_CARRIER_HOST_LUMA;
  return luma < DEFAULT_DARK_LUMA_THRESHOLD ? DARK_CARRIER_STRENGTH : LIGHT_CARRIER_STRENGTH;
}

/** Shared by the bitmap cache and debug labels. Width and height are in device pixels. */
export function resolveCarrierTuning(
  hostLuma: number | null | undefined,
  width: number,
  height: number,
  devicePixelRatio = 1,
): { strength: number; darkMaxLevel: number } {
  const luma = clampLuma(hostLuma);
  const hiDpi =
    devicePixelRatio >= MIN_HIDPI_RATIO &&
    countCarrierBlocks(width) * countCarrierBlocks(height) >= MIN_HIDPI_BLOCKS;
  if (!hiDpi) {
    return {
      strength: resolveWatermarkStrength(luma),
      darkMaxLevel: DEFAULT_DARK_MAX_LEVEL,
    };
  }
  const dark = luma < DEFAULT_DARK_LUMA_THRESHOLD;
  return {
    strength: dark ? HIDPI_DARK_CARRIER_STRENGTH : HIDPI_LIGHT_CARRIER_STRENGTH,
    darkMaxLevel: dark ? HIDPI_DARK_MAX_LEVEL : DEFAULT_DARK_MAX_LEVEL,
  };
}

/** Limit how many old sizes and chart payloads can keep their bitmaps alive. */
const MAX_CARRIER_CACHE_ENTRIES = 32;
/** Leave room in a browser frame for input, layout and paint. */
const CARRIER_SLICE_MS = 8;
const cache = new Map<string, CarrierImageData>();
type CarrierBuild = {
  result: Promise<CarrierImageData | null>;
  waiters: number;
};
const inFlight = new Map<string, CarrierBuild>();
let carrierQueue = Promise.resolve();

type BackgroundScheduler = {
  postTask: (callback: () => void, options?: { priority?: 'background' }) => Promise<void>;
};

function isBackgroundScheduler(value: unknown): value is BackgroundScheduler {
  return (
    value !== null &&
    typeof value === 'object' &&
    'postTask' in value &&
    typeof value.postTask === 'function'
  );
}

function getBackgroundScheduler(): BackgroundScheduler | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  const candidate: unknown = Reflect.get(globalThis, 'scheduler');
  return isBackgroundScheduler(candidate) ? candidate : null;
}

function waitForNextTimer(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Yield between carrier slices at background priority when Prioritized Task
 * Scheduling is available, avoiding setTimeout clamping while keeping input and
 * animation frames ahead of carrier work. Falls back to setTimeout elsewhere.
 */
function waitForNextTask(): Promise<void> {
  const scheduler = getBackgroundScheduler();
  if (scheduler) {
    try {
      return Promise.resolve(scheduler.postTask(() => undefined, { priority: 'background' })).catch(
        waitForNextTimer,
      );
    } catch {
      // Fall back to a timer if the host rejects background task scheduling.
    }
  }
  return waitForNextTimer();
}

function rememberCarrier(key: string, carrier: CarrierImageData): void {
  cache.set(key, carrier);
  if (cache.size > MAX_CARRIER_CACHE_ENTRIES) {
    const oldest = cache.keys().next();
    if (!oldest.done) {
      cache.delete(oldest.value);
    }
  }
}

function queueCarrierBuild(
  cacheKey: string,
  createCarrier: () => Generator<void, CarrierImageData>,
): CarrierBuild {
  const build: CarrierBuild = {
    waiters: 0,
    result: carrierQueue.then(async () => {
      try {
        if (build.waiters === 0) {
          return null;
        }
        await waitForNextTask();
        // A resize or unmount can release the last waiter while the task is scheduled.
        if (build.waiters === 0) {
          return null;
        }
        const steps = createCarrier();
        let sliceStarted = performance.now();
        let step = steps.next();
        while (!step.done) {
          if (performance.now() - sliceStarted >= CARRIER_SLICE_MS) {
            await waitForNextTask();
            if (build.waiters === 0) {
              return null;
            }
            sliceStarted = performance.now();
          }
          step = steps.next();
        }
        if (inFlight.get(cacheKey) === build) {
          rememberCarrier(cacheKey, step.value);
        }
        return step.value;
      } finally {
        if (inFlight.get(cacheKey) === build) {
          inFlight.delete(cacheKey);
        }
      }
    }),
  };

  // A failed build must not block the remaining queue.
  carrierQueue = build.result.then(
    () => undefined,
    () => undefined,
  );
  inFlight.set(cacheKey, build);
  return build;
}

function waitForCarrier(
  build: CarrierBuild,
  signal: AbortSignal | undefined,
): Promise<CarrierImageData | null> {
  build.waiters += 1;
  if (!signal) {
    return build.result;
  }

  return new Promise((resolve, reject) => {
    const abort = () => {
      build.waiters -= 1;
      resolve(null);
    };
    signal.addEventListener('abort', abort, { once: true });
    void build.result.then(
      (carrier) => {
        signal.removeEventListener('abort', abort);
        resolve(carrier);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
    );
  });
}

function clampLuma(hostLuma: number | null | undefined): number {
  return Math.max(
    0,
    Math.min(MAX_8_BIT_CHANNEL, Math.round(hostLuma ?? DEFAULT_CARRIER_HOST_LUMA)),
  );
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Produce the watermark carrier as raw pixel data, sized to the requested
 * device-pixel dimensions. A cache miss queues a sliced build; concurrent
 * requests for the same key share the result.
 *
 * Returns null for invalid dimensions, too few DCT block slots, or an aborted
 * request. Aborting one request does not cancel a build another caller needs.
 */
export async function getOrCreateCarrierImageData(
  key: CarrierKey,
  signal?: AbortSignal,
): Promise<CarrierImageData | null> {
  const { payload, width, height } = key;
  if (
    signal?.aborted ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < MIN_EMBED_SIZE ||
    height < MIN_EMBED_SIZE ||
    !hasEnoughCarrierSlots(width, height)
  ) {
    return null;
  }

  const luma = clampLuma(key.hostLuma);
  const opacity = key.opacity ?? DEFAULT_CARRIER_OPACITY;
  const tuning = resolveCarrierTuning(luma, width, height, key.devicePixelRatio);
  const cacheKey = `${bytesToHex(payload.attribution)}:${width}x${height}:${luma}:${opacity}:${tuning.strength}:${tuning.darkMaxLevel}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    // Map iteration is in insertion order. Move the hit to the newest end.
    cache.delete(cacheKey);
    cache.set(cacheKey, cached);
    return cached;
  }

  const existing = inFlight.get(cacheKey);
  if (existing) {
    return waitForCarrier(existing, signal);
  }

  // Take a snapshot before yielding: callers can mutate the input bytes.
  const bits = encodeChannelBits(encodePayload(payload));
  const build = queueCarrierBuild(cacheKey, () =>
    compositeCarrierSteps(width, height, bits, {
      ...tuning,
      backdropLuma: luma,
      opacity,
    }),
  );
  return waitForCarrier(build, signal);
}

/** Visible for tests and feature-flag teardown. */
export function clearCarrierCache(): void {
  cache.clear();
  inFlight.clear();
}
