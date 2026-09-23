import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

const encodeToBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
};

const decodeFromBase64Url = (value: string): Uint8Array | null => {
  if (!value || !/^[A-Za-z0-9_-]+$/u.test(value)) {
    return null;
  }
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`;
  try {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(padded, 'base64'));
    }
    const binary = atob(padded);
    const output = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      output[index] = binary.charCodeAt(index);
    }
    return output;
  } catch {
    return null;
  }
};

export const compressQueryParamPayload = (payload: string): string =>
  encodeToBase64Url(deflateSync(strToU8(payload)));

export const decompressQueryParamPayload = (
  payload: string,
  maxDecompressedLength: number,
): string | null => {
  const decodedBytes = decodeFromBase64Url(payload);
  if (!decodedBytes) {
    return null;
  }
  try {
    const decompressedPayload = strFromU8(inflateSync(decodedBytes));
    return decompressedPayload.length <= maxDecompressedLength ? decompressedPayload : null;
  } catch {
    return null;
  }
};
