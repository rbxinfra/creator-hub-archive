const BytesPerMegabyte = 1024 * 1024;

const ImageUploadFormats = [
  { label: 'jpeg', mimeType: 'image/jpeg', extensions: ['.jpg', '.jpeg'] },
  { label: 'png', mimeType: 'image/png', extensions: ['.png'] },
  { label: 'bmp', mimeType: 'image/bmp', extensions: ['.bmp'] },
] as const;

export const ImageFormats = ImageUploadFormats.map(({ label }) => label).join(', ');
export const ImageAccept = ImageUploadFormats.flatMap(({ mimeType, extensions }) => [
  mimeType,
  ...extensions,
]).join(',');
export const MaxImageSizeMb = 3;

const MaxImageSizeBytes = MaxImageSizeMb * BytesPerMegabyte;
const AcceptedImageTypes = new Set<string>(ImageUploadFormats.map(({ mimeType }) => mimeType));

export type TMediaError = 'invalidType' | 'tooLarge' | 'tooManyThumbnails' | 'requestFailed';

export const validateImageFile = (file: File): TMediaError | undefined => {
  if (!AcceptedImageTypes.has(file.type)) {
    return 'invalidType';
  }
  if (file.size > MaxImageSizeBytes) {
    return 'tooLarge';
  }
  return undefined;
};
