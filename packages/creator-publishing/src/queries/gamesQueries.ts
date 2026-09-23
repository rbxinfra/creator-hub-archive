import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-games';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const gamesClient = createFetchClient({
  baseUrl: getBEDEV1ServiceBasePath('games'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getGamesDetailsQueryOptions = (universeIds: number[]) => {
  return queryOptions({
    queryKey: ['games', universeIds],
    queryFn: async () => {
      const { data, error } = await gamesClient.GET('/v1/games', {
        params: { query: { universeIds } },
      });
      if (error) {
        throw new Error('Failed to fetch game details.', { cause: error });
      }
      return data;
    },
  });
};
