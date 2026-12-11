import {
  parseCorePlaceVersionSortKey,
  sortCorePlaceVersionFilterOptionsDescending,
} from '@rbx/creator-analytics/core';

export const parsePlaceVersionSortKey = parseCorePlaceVersionSortKey;

export default function sortPlaceVersionFilterOptionsDescending<T extends string>(
  options: readonly T[],
): T[] {
  return sortCorePlaceVersionFilterOptionsDescending(options);
}
