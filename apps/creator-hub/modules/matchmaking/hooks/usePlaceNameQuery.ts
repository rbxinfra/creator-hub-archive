import { useQuery } from '@tanstack/react-query';
import gamesClient from '@modules/clients/games/games';

export const getPlaceNameQueryKey = (placeId: number) =>
  ['matchmaking', 'placeName', placeId] as const;

export function usePlaceNameQuery(placeId: number) {
  return useQuery({
    queryKey: getPlaceNameQueryKey(placeId),
    queryFn: async () => {
      const [placeDetails] = await gamesClient.multigetPlaceDetails([placeId]);
      return placeDetails?.name ?? '';
    },
  });
}
