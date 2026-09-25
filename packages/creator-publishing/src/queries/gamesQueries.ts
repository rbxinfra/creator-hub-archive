import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-games';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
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
      const { data, error, response } = await getGamesClient().GET('/v1/games', {
        params: { query: { universeIds } },
      });
      if (error) {
        throw createQueryError('Failed to fetch game details.', error, response);
      }
      return data;
    },
  });
};
