import { useQuery } from '@tanstack/react-query';
import {
  V1UniversesUniverseIdPlacesGetLimitEnum,
  V1UniversesUniverseIdPlacesGetSortOrderEnum,
} from '@rbx/client-develop/v1';
import developClient from '@modules/clients/develop';
import { loadCursorPage, MAX_AUTOMATIC_CURSOR_PAGES } from '@modules/data-stores-manager/common';
import { isValidPlace } from '@modules/server-management/utils/PlaceUtils';

const PLACES_PAGE_SIZE = V1UniversesUniverseIdPlacesGetLimitEnum.NUMBER_100;

export type ExperiencePlace = {
  placeId: number;
  name: string;
};

const listPlacesPage = (universeId: number, cursor: string) =>
  developClient.getPlacesOfUniverse(
    universeId,
    V1UniversesUniverseIdPlacesGetSortOrderEnum.Asc,
    PLACES_PAGE_SIZE,
    cursor,
  );

export const getExperiencePlacesQueryKey = (universeId: number) =>
  ['matchmaking', 'experiencePlaces', universeId] as const;

export function useExperiencePlacesQuery(universeId: number) {
  return useQuery({
    queryKey: getExperiencePlacesQueryKey(universeId),
    queryFn: async () => {
      const { items } = await loadCursorPage(
        await listPlacesPage(universeId, ''),
        PLACES_PAGE_SIZE * MAX_AUTOMATIC_CURSOR_PAGES,
        ({ data = [] }) =>
          data.filter(isValidPlace).map(({ id, name }): ExperiencePlace => ({ placeId: id, name })),
        ({ nextPageCursor }) => nextPageCursor || null,
        (cursor) => listPlacesPage(universeId, cursor),
      );
      return items;
    },
  });
}
