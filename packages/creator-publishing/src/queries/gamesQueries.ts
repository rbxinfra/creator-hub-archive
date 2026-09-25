import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-games';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getGamesClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('games'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getGamesDetailsQueryOptions = (universeIds: number[]) => {
  return queryOptions({
    queryKey: ['games', universeIds],
    queryFn: async () => {
      const { data, error } = await getGamesClient().GET('/v1/games', {
        params: { query: { universeIds } },
      });
      if (error) {
        throw new Error('Failed to fetch game details.', { cause: error });
      }
      return data;
    },
  });
};
