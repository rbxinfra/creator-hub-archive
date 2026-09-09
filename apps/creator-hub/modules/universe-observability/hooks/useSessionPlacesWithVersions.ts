import { useQuery } from '@tanstack/react-query';
import type { Place } from '@rbx/client-universe-session-metadata-service/v1';
import { placeApi } from '../clients/universeSessionMetadataApi';
import {
  SessionPlaceSchema,
  type SessionPlacesWithVersions,
} from '../types/SessionPlacesWithVersions';

export const getSessionPlacesWithVersionsQueryKey = (universeId: number | undefined) =>
  ['universe-observability', 'session-places-with-versions', { universeId }] as const;

export {
  EMPTY_SESSION_PLACES,
  type SessionPlacesWithVersions,
} from '../types/SessionPlacesWithVersions';

const parseSessionPlacesWithVersions = (
  places: readonly Place[] | undefined,
): SessionPlacesWithVersions => {
  const parsedPlaces: SessionPlacesWithVersions = {};
  (places ?? []).forEach((place) => {
    const parseResult = SessionPlaceSchema.safeParse(place);
    if (!parseResult.success) {
      console.error('Failed to parse session place response.', {
        error: parseResult.error,
        placeId: place.placeId,
      });
      return;
    }

    const { placeId, placeName, versions } = parseResult.data;
    parsedPlaces[placeId] = { placeName, versions };
  });

  return parsedPlaces;
};

const useSessionPlacesWithVersions = (universeId: number | undefined) => {
  return useQuery({
    queryKey: getSessionPlacesWithVersionsQueryKey(universeId),
    queryFn: async ({ signal }) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to load session places.');
      }

      const response = await placeApi.placeGetSessionPlacesWithVersions({ universeId }, { signal });
      return response.places ?? [];
    },
    enabled: universeId != null && universeId > 0,
    select: parseSessionPlacesWithVersions,
  });
};

export default useSessionPlacesWithVersions;
