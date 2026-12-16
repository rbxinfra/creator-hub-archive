import { fileTypeToMimeTypes } from '../constants/commonConstants';

const HEADER_SIZE = 18;
const COLOR_MAPPED_TYPES = new Set([1, 9]);
const TRUE_COLOR_TYPES = new Set([2, 10]);
const GRAYSCALE_TYPES = new Set([3, 11]);
const COLOR_MAP_ENTRY_SIZES = new Set([15, 16, 24, 32]);
const TRUE_COLOR_DEPTHS = new Set([15, 16, 24, 32]);
const INDEXED_DEPTHS = new Set([8, 16]);
const UNCOMPRESSED_TRUE_COLOR = 2;
const RLE_TRUE_COLOR = 10;
const TOP_ORIGIN_BIT = 0x20;
const RIGHT_ORIGIN_BIT = 0x10;
const ALPHA_BITS_MASK = 0b1111;
const RLE_PACKET_BIT = 0x80;

export type TgaDimensions = { width: number; height: number };

export type DecodedTga = TgaDimensions & { data: Uint8ClampedArray<ArrayBuffer> };

export const isTgaFile = (file: File): boolean =>
  file.name.toLowerCase().endsWith('.tga') || (fileTypeToMimeTypes.tga ?? []).includes(file.type);

// The descriptor (origin and alpha bits) is left unchecked, since many writers fill it loosely.
const isValidTgaHeader = (bytes: Uint8Array): boolean => {
  const colorMapType = bytes[1];
  const imageType = bytes[2];
  const colorMapLength = bytes[5] | (bytes[6] << 8);
  const bitsPerPixel = bytes[16];
  if (colorMapType > 1 || (colorMapType === 1 && !COLOR_MAP_ENTRY_SIZES.has(bytes[7]))) {
    return false;
  }
  if (COLOR_MAPPED_TYPES.has(imageType)) {
    return colorMapType === 1 && colorMapLength > 0 && INDEXED_DEPTHS.has(bitsPerPixel);
  }
  if (TRUE_COLOR_TYPES.has(imageType)) {
    return TRUE_COLOR_DEPTHS.has(bitsPerPixel);
  }
  return GRAYSCALE_TYPES.has(imageType) && INDEXED_DEPTHS.has(bitsPerPixel);
};

const parseDimensions = (bytes: Uint8Array): TgaDimensions | null => {
  if (bytes.length < HEADER_SIZE || !isValidTgaHeader(bytes)) {
    return null;
  }
  const width = bytes[12] | (bytes[13] << 8);
  const height = bytes[14] | (bytes[15] << 8);
  return width > 0 && height > 0 ? { width, height } : null;
};

/** `blob.arrayBuffer()`, which Safari 12-13 lack, with a FileReader fallback. */
export const readArrayBuffer = (blob: Blob): Promise<ArrayBuffer> => {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader did not return an ArrayBuffer'));
      }
    });
    reader.addEventListener('error', () => reject(reader.error ?? new Error('FileReader failed')));
    reader.readAsArrayBuffer(blob);
  });
};

/** Width and height from the TGA header, or null when the header isn't a valid TGA header. */
export const readTgaDimensions = async (file: File): Promise<TgaDimensions | null> => {
  try {
    return parseDimensions(new Uint8Array(await readArrayBuffer(file.slice(0, HEADER_SIZE))));
  } catch {
    return null;
  }
};

/**
 * Decodes uncompressed and RLE true-color TGA (24 or 32 bits per pixel) into RGBA pixels, top row
 * first. Returns null for other TGA variants and for truncated data.
 */
export const decodeTga = (buffer: ArrayBuffer): DecodedTga | null => {
  const bytes = new Uint8Array(buffer);
  const dimensions = parseDimensions(bytes);
  const imageType = bytes[2];
  const bitsPerPixel = bytes[16];
  if (
    !dimensions ||
    (imageType !== UNCOMPRESSED_TRUE_COLOR && imageType !== RLE_TRUE_COLOR) ||
    (bitsPerPixel !== 24 && bitsPerPixel !== 32)
  ) {
    return null;
  }

  const { width, height } = dimensions;
  const descriptor = bytes[17];
  const isTopOrigin = (descriptor & TOP_ORIGIN_BIT) !== 0;
  const isRightOrigin = (descriptor & RIGHT_ORIGIN_BIT) !== 0;
  // Many 32-bit files declare no alpha bits and leave the alpha bytes at 0; treat those as opaque.
  const hasAlpha = bitsPerPixel === 32 && (descriptor & ALPHA_BITS_MASK) !== 0;
  const bytesPerPixel = bitsPerPixel / 8;
  const colorMapBytes = bytes[1] ? (bytes[5] | (bytes[6] << 8)) * Math.ceil(bytes[7] / 8) : 0;
  let offset = HEADER_SIZE + bytes[0] + colorMapBytes;

  const pixelCount = width * height;
  const data = new Uint8ClampedArray(pixelCount * 4);
  const writePixel = (index: number, source: number) => {
    const row = Math.floor(index / width);
    const column = index - row * width;
    const y = isTopOrigin ? row : height - 1 - row;
    const x = isRightOrigin ? width - 1 - column : column;
    const target = (y * width + x) * 4;
    data[target] = bytes[source + 2];
    data[target + 1] = bytes[source + 1];
    data[target + 2] = bytes[source];
    data[target + 3] = hasAlpha ? bytes[source + 3] : 255;
  };

  if (imageType === UNCOMPRESSED_TRUE_COLOR) {
    if (offset + pixelCount * bytesPerPixel > bytes.length) {
      return null;
    }
    for (let index = 0; index < pixelCount; index += 1) {
      writePixel(index, offset + index * bytesPerPixel);
    }
    return { width, height, data };
  }

  let index = 0;
  while (index < pixelCount) {
    if (offset >= bytes.length) {
      return null;
    }
    const packet = bytes[offset];
    offset += 1;
    const count = (packet & ~RLE_PACKET_BIT) + 1;
    const isRepeat = (packet & RLE_PACKET_BIT) !== 0;
    const packetBytes = isRepeat ? bytesPerPixel : count * bytesPerPixel;
    if (index + count > pixelCount || offset + packetBytes > bytes.length) {
      return null;
    }
    for (let k = 0; k < count; k += 1) {
      writePixel(index, isRepeat ? offset : offset + k * bytesPerPixel);
      index += 1;
    }
    offset += packetBytes;
  }
  return { width, height, data };
};

const toPngBlob = async (file: File): Promise<Blob | null> => {
  try {
    const decoded = decodeTga(await readArrayBuffer(file));
    if (!decoded) {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const context = canvas.getContext('2d');
    if (!context) {
      return null;
    }
    context.putImageData(new ImageData(decoded.data, decoded.width, decoded.height), 0, 0);
    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
  } catch {
    return null;
  }
};

const pngCache = new WeakMap<File, Promise<Blob | null>>();

/**
 * Object URL the browser can display for `file`. TGA files are converted to PNG, since browsers
 * can't show TGA; when that fails the raw file URL is returned. The caller owns (and revokes) it.
 */
export const getDisplayImageUrl = async (file: File): Promise<string> => {
  if (!isTgaFile(file)) {
    return URL.createObjectURL(file);
  }
  let png = pngCache.get(file);
  if (!png) {
    png = toPngBlob(file);
    pngCache.set(file, png);
  }
  return URL.createObjectURL((await png) ?? file);
};
