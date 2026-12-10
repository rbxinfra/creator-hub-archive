import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getAssetNamesQueryOptions,
  getPlaceImageMediaQueryOptions,
  getUniverseIconQueryOptions,
} from '../../queries/gameDetailsMediaQueries';
import { usePublishingData } from '../contexts/PublishingDataContext';
import {
  getMissingGameDetails,
  type TGameDetailsField,
  type TGameDetailsMediaCheck,
} from './isGameDetailsComplete';

export type TGameDetailsFulfillment = 'pending' | 'error' | 'incomplete' | 'complete';

const EmptyThumbnailIds: readonly number[] = [];
const EmptyMissingFields: readonly TGameDetailsField[] = [];

export const useGameDetailsStatus = (): {
  fulfillment: TGameDetailsFulfillment;
  missingFields: readonly TGameDetailsField[];
} => {
  const {
    universeId,
    experience,
    isExperienceGenrePending = false,
    isExperienceGenreError = false,
  } = usePublishingData();
  const iconQuery = useQuery(getUniverseIconQueryOptions(universeId));
  const mediaQuery = useQuery(getPlaceImageMediaQueryOptions(experience.rootPlaceId));
  const iconImageId = iconQuery.data;
  const thumbnailIds = mediaQuery.data ?? EmptyThumbnailIds;
  const assetIds = [
    ...(typeof iconImageId === 'number' ? [iconImageId] : []),
    ...(mediaQuery.isSuccess ? thumbnailIds : []),
  ];
  const hasAssetIds = assetIds.length > 0;
  const namesQuery = useQuery({
    ...getAssetNamesQueryOptions(assetIds),
    enabled: iconQuery.isSuccess && mediaQuery.isSuccess && hasAssetIds,
  });

  const media = useMemo<TGameDetailsMediaCheck>(() => {
    if (
      iconQuery.status === 'error' ||
      mediaQuery.status === 'error' ||
      namesQuery.status === 'error'
    ) {
      return { status: 'error' };
    }
    if (iconQuery.status !== 'success' || mediaQuery.status !== 'success') {
      return { status: 'pending' };
    }
    if (!hasAssetIds) {
      return { status: 'ready', iconAssetName: undefined, thumbnailAssetNames: [] };
    }
    if (namesQuery.status !== 'success') {
      return { status: 'pending' };
    }

    const iconAssetName =
      typeof iconImageId === 'number' ? namesQuery.data.get(iconImageId) : undefined;
    const thumbnailAssetNames = thumbnailIds.map((thumbnailId) => namesQuery.data.get(thumbnailId));
    if (
      (typeof iconImageId === 'number' && iconAssetName === undefined) ||
      thumbnailAssetNames.some((assetName) => assetName === undefined)
    ) {
      return { status: 'error' };
    }
    return {
      status: 'ready',
      iconAssetName,
      thumbnailAssetNames: thumbnailAssetNames.filter(
        (assetName): assetName is string => assetName !== undefined,
      ),
    };
  }, [
    hasAssetIds,
    iconImageId,
    iconQuery.status,
    mediaQuery.status,
    namesQuery.data,
    namesQuery.status,
    thumbnailIds,
  ]);

  const missingFields = useMemo(
    () =>
      media.status === 'ready'
        ? getMissingGameDetails({
            name: experience.name,
            description: experience.description,
            genre: experience.genre,
            media,
          })
        : EmptyMissingFields,
    [experience.name, experience.description, experience.genre, media],
  );

  if (media.status === 'error' || isExperienceGenreError) {
    return { fulfillment: 'error', missingFields: EmptyMissingFields };
  }
  if (media.status === 'pending' || isExperienceGenrePending) {
    return { fulfillment: 'pending', missingFields: EmptyMissingFields };
  }

  return { fulfillment: missingFields.length === 0 ? 'complete' : 'incomplete', missingFields };
};

const useGameDetailsComplete = (): TGameDetailsFulfillment => useGameDetailsStatus().fulfillment;

export default useGameDetailsComplete;
