import { useQuery } from '@tanstack/react-query';
import {
  getAssetNamesQueryOptions,
  getPlaceImageMediaQueryOptions,
  getUniverseIconQueryOptions,
} from '../../queries/gameDetailsMediaQueries';
import { usePublishingData } from '../contexts/PublishingDataContext';
import { isGameDetailsComplete, type TGameDetailsMediaCheck } from './isGameDetailsComplete';

export type TGameDetailsFulfillment = 'pending' | 'error' | 'incomplete' | 'complete';

const useGameDetailsComplete = (): TGameDetailsFulfillment => {
  const {
    universeId,
    experience,
    isExperienceGenrePending = false,
    isExperienceGenreError = false,
  } = usePublishingData();
  const iconQuery = useQuery(getUniverseIconQueryOptions(universeId));
  const mediaQuery = useQuery(getPlaceImageMediaQueryOptions(experience.rootPlaceId));
  const iconImageId = iconQuery.data;
  const thumbnailIds = mediaQuery.data ?? [];
  const assetIds = [
    ...(typeof iconImageId === 'number' ? [iconImageId] : []),
    ...(mediaQuery.isSuccess ? thumbnailIds : []),
  ];
  const namesQuery = useQuery({
    ...getAssetNamesQueryOptions(assetIds),
    enabled: iconQuery.isSuccess && mediaQuery.isSuccess && assetIds.length > 0,
  });

  let media: TGameDetailsMediaCheck;
  if (iconQuery.isError || mediaQuery.isError || namesQuery.isError) {
    media = { status: 'error' };
  } else if (!iconQuery.isSuccess || !mediaQuery.isSuccess) {
    media = { status: 'pending' };
  } else if (assetIds.length === 0) {
    media = { status: 'ready', iconAssetName: undefined, thumbnailAssetNames: [] };
  } else if (!namesQuery.isSuccess) {
    media = { status: 'pending' };
  } else {
    const iconAssetName =
      typeof iconImageId === 'number' ? namesQuery.data.get(iconImageId) : undefined;
    const thumbnailAssetNames = thumbnailIds.map((thumbnailId) => namesQuery.data.get(thumbnailId));
    if (
      (typeof iconImageId === 'number' && iconAssetName === undefined) ||
      thumbnailAssetNames.some((assetName) => assetName === undefined)
    ) {
      media = { status: 'error' };
    } else {
      media = {
        status: 'ready',
        iconAssetName,
        thumbnailAssetNames: thumbnailAssetNames.filter(
          (assetName): assetName is string => assetName !== undefined,
        ),
      };
    }
  }

  if (media.status === 'error' || isExperienceGenreError) {
    return 'error';
  }
  if (media.status === 'pending' || isExperienceGenrePending) {
    return 'pending';
  }

  return isGameDetailsComplete({
    name: experience.name,
    description: experience.description,
    genre: experience.genre,
    media,
  })
    ? 'complete'
    : 'incomplete';
};

export default useGameDetailsComplete;
