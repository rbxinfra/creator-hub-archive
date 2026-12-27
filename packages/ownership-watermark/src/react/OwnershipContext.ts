/**
 * React context for the ownership watermark.
 *
 * `OwnershipContext` carries the payload that the renderer embeds. It is the
 * bottom of the React layer in this package; the pure-TS core in ../core owns the
 * encode/decode and the payload format, so Node-side consumers never have to
 * pull React into their bundle.
 */

import { createContext } from 'react';
import type { OwnershipPayload } from '../core';

export type OwnershipContextValue = {
  /** Payload to embed. Without this, renderers skip. */
  payload: OwnershipPayload | null;
  /**
   * When false, a bare `<OwnershipWatermark />` renders nothing. There is no
   * environment- or bundler-level kill switch.
   */
  enabled: boolean;
};

export const OwnershipContext = createContext<OwnershipContextValue | null>(null);
