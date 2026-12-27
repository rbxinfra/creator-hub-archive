/**
 * Spatial block-to-channel-bit mapping used by both the encoder and decoder.
 *
 * Each 8x8 LL/DCT block now carries four signalling lanes (four distinct
 * coefficient pairs in lanes.ts), so the mapping key is
 * `(bx, by, lane)` rather than just `(bx, by)`. The hash still has the same
 * crop-survival invariant as the earlier prototype: any integer crop offset in block
 * space becomes a constant cyclic rotation of the recovered channel-bit vector.
 *
 * The coefficients (29, 23, 77) come from a search for 180 channel bits. They
 * spread the blocks that carry the same bit as far apart as possible, which
 * keeps local damage (a title bar, a legend, an axis) from erasing most of one
 * bit's votes and avoids the structured, easily seen patterns of small
 * coefficients. On a 30x20-block grid (a 480x320 chart) the average distance
 * between same-slot cells is 6.84 blocks, 95% of the hexagonal-lattice bound
 * (7.21), and every bit gets 12 to 14 votes.
 */

import { CHANNEL_BIT_LENGTH } from './channelCodec';

const BLOCK_COLUMN_STRIDE = 29;
const BLOCK_ROW_STRIDE = 23;
const SIGNAL_LANE_STRIDE = 77;

/**
 * 29, 23, and 77 are all coprime with CHANNEL_BIT_LENGTH (180), so a block crop
 * is a cyclic rotation of the channel and a block's four lanes land on four
 * different bits.
 */
export function bitSlotForBlock(bx: number, by: number, lane = 0): number {
  const h = bx * BLOCK_COLUMN_STRIDE + by * BLOCK_ROW_STRIDE + lane * SIGNAL_LANE_STRIDE;
  return ((h % CHANNEL_BIT_LENGTH) + CHANNEL_BIT_LENGTH) % CHANNEL_BIT_LENGTH;
}
