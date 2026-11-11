export const DefaultGameIconAssetName = 'default-game-icon.jpg';
export const DefaultGameThumbnailAssetName = 'default-game-thumbnail.jpg';

export type TGameDetailsMediaCheck =
  | { status: 'pending' | 'error' }
  | {
      status: 'ready';
      /** Missing when the universe has no uploaded icon image. */
      iconAssetName?: string;
      thumbnailAssetNames: string[];
    };

export const isGameDetailsComplete = ({
  name,
  description,
  genre,
  media,
}: {
  name?: string | null;
  description?: string | null;
  genre?: string | null;
  media: TGameDetailsMediaCheck;
}): boolean => {
  if (media.status !== 'ready') {
    return false;
  }
  if (name == null || name.trim() === '' || description == null || description.trim() === '') {
    return false;
  }
  if (genre == null || genre.trim() === '') {
    return false;
  }
  if (media.iconAssetName === undefined || media.iconAssetName === DefaultGameIconAssetName) {
    return false;
  }
  if (
    media.thumbnailAssetNames.length === 0 ||
    media.thumbnailAssetNames.every((assetName) => assetName === DefaultGameThumbnailAssetName)
  ) {
    return false;
  }
  return true;
};
