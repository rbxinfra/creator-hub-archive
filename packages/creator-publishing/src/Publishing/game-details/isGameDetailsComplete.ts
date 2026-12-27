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

export type TGameDetailsField = 'name' | 'description' | 'genre' | 'icon' | 'thumbnail';
const GameDetailsFields: readonly TGameDetailsField[] = [
  'name',
  'description',
  'genre',
  'icon',
  'thumbnail',
];

type TGameDetailsCheck = {
  name?: string | null;
  description?: string | null;
  genre?: string | null;
  media: TGameDetailsMediaCheck;
};

export const getMissingGameDetails = ({
  name,
  description,
  genre,
  media,
}: TGameDetailsCheck): TGameDetailsField[] => {
  if (media.status !== 'ready') {
    return [];
  }

  const missing: Record<TGameDetailsField, boolean> = {
    name: !name?.trim(),
    description: !description?.trim(),
    genre: !genre?.trim(),
    icon: media.iconAssetName === undefined || media.iconAssetName === DefaultGameIconAssetName,
    thumbnail: media.thumbnailAssetNames.every(
      (assetName) => assetName === DefaultGameThumbnailAssetName,
    ),
  };
  return GameDetailsFields.filter((field) => missing[field]);
};

export const isGameDetailsComplete = (details: TGameDetailsCheck): boolean =>
  details.media.status === 'ready' && getMissingGameDetails(details).length === 0;
