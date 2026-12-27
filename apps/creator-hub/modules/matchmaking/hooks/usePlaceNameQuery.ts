import { skipToken, useQuery } from '@tanstack/react-query';
import gamesClient from '@modules/clients/games/games';

export const getPlaceNameQueryKey = (placeId: number | undefined) =>
  ['matchmaking', 'placeName', placeId] as const;

export function usePlaceNameQuery(placeId: number | undefined) {
  return useQuery({
    queryKey: getPlaceNameQueryKey(placeId),
    queryFn: placeId
      ? async () => {
          const [placeDetails] = await gamesClient.multigetPlaceDetails([placeId]);
          return placeDetails?.name ?? '';
        }
      : skipToken,
  });
}
