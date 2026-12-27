import sortPlaceVersionFilterOptionsDescending from '@modules/experience-analytics-shared/utils/sortPlaceVersionFilterOptionsDescending';
import type { SessionPlacesWithVersions } from '../types/SessionPlacesWithVersions';

export const getSelectedPlaceVersionOptions = (
  places: SessionPlacesWithVersions,
  selectedPlaceIds: readonly string[] | undefined,
): string[] => {
  if (selectedPlaceIds === undefined || selectedPlaceIds.length === 0) {
    return [];
  }

  const versions = new Set<number>();
  selectedPlaceIds.forEach((placeId) => {
    places[placeId]?.versions.forEach((version) => {
      if (Number.isInteger(version)) {
        versions.add(version);
      }
    });
  });

  return sortPlaceVersionFilterOptionsDescending([...versions].map(String));
};

export const prunePlaceVersions = (
  selectedVersions: readonly number[] | undefined,
  allowedVersionOptions: readonly string[],
): number[] => {
  if (selectedVersions === undefined || selectedVersions.length === 0) {
    return [];
  }

  const allowedVersionSet = new Set(allowedVersionOptions);
  return selectedVersions.filter((version) => allowedVersionSet.has(String(version)));
};
