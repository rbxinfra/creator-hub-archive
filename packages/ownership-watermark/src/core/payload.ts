/**
 * Payload schema for the ownership watermark.
 *
 * The watermark embeds 100 plain attribution bits. This module treats them as
 * opaque bytes; `../attribution.ts` packs and unpacks the fields. There are no
 * keys and no MAC: the decoder shows who rendered the chart, it does not
 * authenticate it.
 *
 * Layout (132 bits, MSB-first):
 *   bits   0..7      magic discriminator
 *   bits   8..11     payload version (=4)
 *   bits  12..15     codec profile (=2, the DWT/DCT + 180-bit channel codec)
 *   bits  16..115    attribution (100 bits)
 *   bits 116..131    CRC-16 over bits 0..115
 *
 * The CRC is a fast visual-decode discriminator: it tells a real watermark from
 * noise. Payload versions 1 to 3 belonged to the earlier opaque-token format and
 * are not supported here.
 */

import { BitReader, BitWriter } from './bits';

const PAYLOAD_MAGIC = 108;
const PAYLOAD_MAGIC_BITS = 8;
const PAYLOAD_VERSION_BITS = 4;
const CODEC_PROFILE_BITS = 4;
const CRC_BITS = 16;
const CRC_POLY = 0x1021;

export const PAYLOAD_VERSION = 4;
export const WATERMARK_CODEC_PROFILE = 2;
export const ATTRIBUTION_BIT_LENGTH = 100;
export const ATTRIBUTION_BYTE_LENGTH = Math.ceil(ATTRIBUTION_BIT_LENGTH / 8);
/** Unused low bits of the final attribution byte. */
export const ATTRIBUTION_PADDING_BITS = ATTRIBUTION_BYTE_LENGTH * 8 - ATTRIBUTION_BIT_LENGTH;
/** The header and attribution that the CRC covers, before the stored CRC bits. */
export const PAYLOAD_PREFIX_BIT_LENGTH =
  PAYLOAD_MAGIC_BITS + PAYLOAD_VERSION_BITS + CODEC_PROFILE_BITS + ATTRIBUTION_BIT_LENGTH;
export const PAYLOAD_BIT_LENGTH = PAYLOAD_PREFIX_BIT_LENGTH + CRC_BITS;

/** Bits of the last attribution byte that carry data; the rest must be zero. */
const LAST_BYTE_DATA_BITS = 8 - ATTRIBUTION_PADDING_BITS;

/** `attribution` holds 100 bits MSB-first in 13 bytes; the last byte's low four bits are zero. */
export type OwnershipPayload = {
  version: typeof PAYLOAD_VERSION;
  codecProfile: typeof WATERMARK_CODEC_PROFILE;
  attribution: Uint8Array;
};

export type DecodePayloadFailureReason =
  | 'crc'
  | 'integrity'
  | 'unsupported_version'
  | 'unsupported_profile';

export type DecodedPayload =
  | { ok: true; payload: OwnershipPayload; rawBits: Uint8Array }
  | { ok: false; reason: DecodePayloadFailureReason; rawBits: Uint8Array };

export type CreateOwnershipPayloadParams = {
  /** 13 bytes holding 100 attribution bits MSB-first; the last byte's low 4 bits must be zero. */
  attribution: Uint8Array;
};

function bitsToUint(bits: ArrayLike<number>): number {
  let v = 0;
  for (const bit of Array.from(bits)) {
    v = (v << 1) | (bit & 1);
  }
  return v;
}

/** CRC-16 over the payload prefix, as stored in the last 16 payload bits. */
export function crc16(bits: ArrayLike<number>): number {
  let reg = 65535;
  for (const bit of Array.from(bits)) {
    const top = (reg >> 15) & 1;
    reg = ((reg << 1) & 65535) | (bit & 1);
    if (top === 1) {
      reg ^= CRC_POLY;
    }
  }
  for (let i = 0; i < CRC_BITS; i += 1) {
    const top = (reg >> 15) & 1;
    reg = (reg << 1) & 65535;
    if (top === 1) {
      reg ^= CRC_POLY;
    }
  }
  return reg & 65535;
}

function cloneAttribution(attribution: Uint8Array): Uint8Array {
  if (!(attribution instanceof Uint8Array)) {
    throw new TypeError('encodePayload: attribution must be a Uint8Array');
  }
  if (attribution.length !== ATTRIBUTION_BYTE_LENGTH) {
    throw new Error(
      `encodePayload: attribution must be ${String(ATTRIBUTION_BYTE_LENGTH)} bytes, got ${String(
        attribution.length,
      )}`,
    );
  }
  if ((attribution[ATTRIBUTION_BYTE_LENGTH - 1] & ((1 << ATTRIBUTION_PADDING_BITS) - 1)) !== 0) {
    throw new Error(
      `encodePayload: the low ${String(ATTRIBUTION_PADDING_BITS)} bits of the last attribution byte must be zero`,
    );
  }
  return Uint8Array.from(attribution);
}

export function createOwnershipPayload({
  attribution,
}: CreateOwnershipPayloadParams): OwnershipPayload {
  return {
    version: PAYLOAD_VERSION,
    codecProfile: WATERMARK_CODEC_PROFILE,
    attribution: cloneAttribution(attribution),
  };
}

export function encodePayload(payload: OwnershipPayload): Uint8Array {
  const { version, codecProfile }: { version: number; codecProfile: number } = payload;
  if (version !== PAYLOAD_VERSION) {
    throw new Error(
      `encodePayload: version must be ${String(PAYLOAD_VERSION)}, got ${String(version)}`,
    );
  }
  if (codecProfile !== WATERMARK_CODEC_PROFILE) {
    throw new Error(
      `encodePayload: codecProfile must be ${String(WATERMARK_CODEC_PROFILE)}, got ${String(
        codecProfile,
      )}`,
    );
  }
  const attribution = cloneAttribution(payload.attribution);

  const writer = new BitWriter();
  writer.writeBits(PAYLOAD_MAGIC, PAYLOAD_MAGIC_BITS);
  writer.writeBits(PAYLOAD_VERSION, PAYLOAD_VERSION_BITS);
  writer.writeBits(WATERMARK_CODEC_PROFILE, CODEC_PROFILE_BITS);
  for (const byte of attribution.subarray(0, -1)) {
    writer.writeBits(byte, 8);
  }
  writer.writeBits(
    attribution[ATTRIBUTION_BYTE_LENGTH - 1] >> ATTRIBUTION_PADDING_BITS,
    LAST_BYTE_DATA_BITS,
  );
  writer.writeBits(crc16(writer.toArray()), CRC_BITS);
  return writer.toArray();
}

export function decodePayload(bits: ArrayLike<number>): DecodedPayload {
  if (bits.length !== PAYLOAD_BIT_LENGTH) {
    throw new Error(
      `decodePayload: expected ${String(PAYLOAD_BIT_LENGTH)}-bit payload, got ${String(
        bits.length,
      )}`,
    );
  }
  const raw = Uint8Array.from({ length: bits.length }, (_, i) => bits[i] & 1);
  const prefix = raw.slice(0, PAYLOAD_PREFIX_BIT_LENGTH);
  if (bitsToUint(raw.slice(prefix.length)) !== crc16(prefix)) {
    return { ok: false, reason: 'crc', rawBits: raw };
  }

  const reader = new BitReader(prefix);
  if (reader.readBits(PAYLOAD_MAGIC_BITS) !== PAYLOAD_MAGIC) {
    return { ok: false, reason: 'integrity', rawBits: raw };
  }
  if (reader.readBits(PAYLOAD_VERSION_BITS) !== PAYLOAD_VERSION) {
    return { ok: false, reason: 'unsupported_version', rawBits: raw };
  }
  if (reader.readBits(CODEC_PROFILE_BITS) !== WATERMARK_CODEC_PROFILE) {
    return { ok: false, reason: 'unsupported_profile', rawBits: raw };
  }

  const attribution = new Uint8Array(ATTRIBUTION_BYTE_LENGTH);
  for (let i = 0; i < ATTRIBUTION_BYTE_LENGTH - 1; i += 1) {
    attribution[i] = reader.readBits(8);
  }
  attribution[ATTRIBUTION_BYTE_LENGTH - 1] =
    reader.readBits(LAST_BYTE_DATA_BITS) << ATTRIBUTION_PADDING_BITS;
  return {
    ok: true,
    payload: { version: PAYLOAD_VERSION, codecProfile: WATERMARK_CODEC_PROFILE, attribution },
    rawBits: raw,
  };
}
