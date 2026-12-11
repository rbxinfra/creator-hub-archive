import React, { useContext, useMemo, type ReactNode } from 'react';
import { packAttribution, type Attribution } from '../attribution';
import { createOwnershipPayload, type OwnershipPayload } from '../core';
import { OwnershipContext } from './OwnershipContext';
import OwnershipWatermark, { type OwnershipWatermarkProps } from './OwnershipWatermark';

export type OwnershipWatermarkRootProps = {
  /**
   * What the chart is, packed into the payload in the browser. Null disables
   * this subtree. An attribution that cannot be packed (a resource id out of
   * range, a conversation id that is not a GUID) renders no watermark.
   */
  attribution?: Attribution | null;
  /** An already packed payload. Takes precedence over `attribution`. Null disables this subtree. */
  payload?: OwnershipPayload | null;
  /** Optional opacity forwarded to the default `<OwnershipWatermark />` child. */
  opacity?: OwnershipWatermarkProps['opacity'];
  /**
   * Optional children for advanced composition. When omitted, the root renders
   * a default `<OwnershipWatermark />`, which is the common ChartCard slot use.
   */
  children?: ReactNode;
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from({ length: hex.length / 2 }, (_, i) =>
    Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16),
  );
}

const warnedMessages = new Set<string>();

/** The attribution bytes as hex, or null when they cannot be packed. */
function packToHex(attribution: Attribution): string | null {
  try {
    return bytesToHex(packAttribution(attribution));
  } catch (error) {
    const message = `[OwnershipWatermark] Not rendering: ${error instanceof Error ? error.message : String(error)}`;
    // A chart re-renders on hover and refresh; say it once.
    if (process.env.NODE_ENV !== 'production' && !warnedMessages.has(message)) {
      warnedMessages.add(message);
      console.warn(message);
    }
    return null;
  }
}

/**
 * The payload for an attribution, with a stable identity while the packed bits
 * stay the same, so a re-render doesn't repaint the carrier.
 */
function usePackedPayload(attribution: Attribution | null | undefined): OwnershipPayload | null {
  const hex = attribution ? packToHex(attribution) : null;
  return useMemo(
    () => (hex === null ? null : createOwnershipPayload({ attribution: hexToBytes(hex) })),
    [hex],
  );
}

const OwnershipWatermarkRoot: React.FC<OwnershipWatermarkRootProps> = ({
  attribution,
  payload,
  opacity,
  children,
}) => {
  const parent = useContext(OwnershipContext);
  const packed = usePackedPayload(attribution);

  let resolved: OwnershipPayload | null;
  let enabled: boolean;
  if (payload !== undefined) {
    resolved = payload;
    enabled = payload !== null;
  } else if (attribution !== undefined) {
    resolved = packed;
    enabled = packed !== null;
  } else {
    // Nothing of our own: inherit the nearest ancestor's payload, if any.
    resolved = parent?.payload ?? null;
    enabled = parent?.enabled ?? resolved !== null;
  }

  const value = useMemo(() => ({ payload: resolved, enabled }), [enabled, resolved]);
  if (resolved === null && payload === undefined && attribution === undefined) {
    return children ? <>{children}</> : null;
  }

  return (
    <OwnershipContext.Provider value={value}>
      {children ?? <OwnershipWatermark opacity={opacity} />}
    </OwnershipContext.Provider>
  );
};

export default OwnershipWatermarkRoot;
