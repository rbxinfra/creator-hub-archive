/**
 * The signalling lanes shared by the carrier builder and the decoder.
 *
 * Each 8x8 LL/DCT block carries four signalling lanes: four DCT coefficient
 * pairs, each of which carries one vote for one channel bit (see blockMap.ts).
 * Spreading the same payload over more mid-frequency pairs lets the runtime
 * lower each pair's amplitude, reducing visible carrier texture while keeping
 * enough aggregate soft-vote energy for the decoder.
 */

export type SignalPair = {
  u1: number;
  v1: number;
  u2: number;
  v2: number;
  /** Carrier-only amplitude multiplier. */
  weight?: number;
};

/**
 * Signalling coefficient pairs. Chosen to sit on mid-frequency diagonals of
 * the 8x8 DCT with approximately equal JPEG luma quantisation within each
 * pair, so a Slack-recompressed JPEG degrades both coefficients by roughly
 * the same amount, preserving the sign of their difference. We deliberately
 * use four lanes with a 0.5 amplitude multiplier instead of two higher-
 * amplitude lanes, so the carrier energy is spread across more bases and reads
 * less like a repeated background texture.
 *
 *   u=2, v=3 -> JPEG luma quant-table value 22
 *   u=3, v=2 -> JPEG luma quant-table value 24
 *   u=1, v=4 -> 22; u=4, v=1 -> 26
 *   u=2, v=4 -> 37; u=4, v=2 -> 40
 *   u=3, v=4 -> 56; u=4, v=3 -> 51
 */
export const DEFAULT_PAIRS: SignalPair[] = [
  { u1: 2, v1: 3, u2: 3, v2: 2, weight: 0.5 },
  { u1: 1, v1: 4, u2: 4, v2: 1, weight: 0.5 },
  { u1: 2, v1: 4, u2: 4, v2: 2, weight: 0.5 },
  { u1: 3, v1: 4, u2: 4, v2: 3, weight: 0.5 },
];

/** Minimum image side (in CSS pixels) for the watermark to be embeddable at all. */
export const MIN_EMBED_SIZE = 32;
