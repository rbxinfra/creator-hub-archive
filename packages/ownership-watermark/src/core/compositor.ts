/**
 * How a browser blends the carrier canvas over the chart card, per colour channel.
 *
 * Measured against real Chromium and Firefox screenshots (100% of pixels on light and dark
 * cards, 1x and 2x): the CSS opacity becomes an 8-bit alpha `ceil(a * 255)` (0.025 becomes
 * 7/255) and the division by 255 truncates. Safari is unmeasured.
 */

import { MAX_8_BIT_CHANNEL } from './color';

/** Keep floating-point noise just above an integer from rounding alpha up an extra level. */
const ALPHA_ROUNDING_TOLERANCE = 1e-9;

/** The blended channel value for carrier value `c` over backdrop value `b` at CSS opacity `opacity`. */
export function compositeChannel(c: number, b: number, opacity: number): number {
  const alpha = Math.ceil(opacity * MAX_8_BIT_CHANNEL - ALPHA_ROUNDING_TOLERANCE);
  return Math.floor((alpha * c + (MAX_8_BIT_CHANNEL - alpha) * b) / MAX_8_BIT_CHANNEL);
}
