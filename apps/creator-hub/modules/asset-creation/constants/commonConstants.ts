import { Asset } from '@modules/miscellaneous/common';

export const fileTypeToMimeTypes: { [key in string]: string[] } = {
  mp3: ['audio/mpeg'],
  jpg: ['image/jpg', 'image/jpeg'],
  tga: ['image/targa', 'image/tga', 'image/x-targa', 'image/x-tga'],
  ogg: ['audio/ogg', 'video/ogg', 'application/ogg'],
  flac: ['audio/flac'],
  wav: ['audio/wav', 'audio/x-wav'],
  md: ['text/markdown', 'text/x-markdown'],
  txt: ['text/plain'],
};

export const assetTypeToMimeCategory: { [key in Asset]?: string } = {
  [Asset.Audio]: 'audio',
  [Asset.Video]: 'video',
  [Asset.Decal]: 'image',
  [Asset.TShirt]: 'image',
  [Asset.Shirt]: 'image',
  [Asset.Pants]: 'image',
  [Asset.AvatarBackground]: 'image',
  [Asset.TextDocument]: 'text',
};

export const imagePreviewRequiredAssetTypes: Set<Asset> = new Set<Asset>([
  Asset.Decal,
  Asset.TShirt,
  Asset.Shirt,
  Asset.Pants,
  Asset.AvatarBackground,
]);

export const assetUploadOperationStatusPollingIntervalMs = 1000;
export const assetUploadOperationStatusPollingMaxRetries = 11;
// Base of the exponential backoff between consecutive transient poll retries:
// delay = intervalMs * base ** consecutivePollErrors (1s, 2s, 4s ...).
export const assetUploadOperationStatusBackoffBase = 2;
// Number of consecutive transient getOperationStatus failures tolerated (with backoff)
// before the poll gives up and surfaces an error, so a single network/gateway blip does
// not abort an upload that is still succeeding server-side.
export const assetUploadOperationStatusMaxConsecutivePollErrors = 3;
