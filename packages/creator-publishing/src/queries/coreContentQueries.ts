import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-core-content-api';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const coreContentClient = createFetchClient({
  baseUrl: getBEDEV2ServiceBasePath('core-content'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getUniverseAudienceReachQueryKey = (universeId: number) =>
  ['coreContent', 'audienceReach', universeId] as const;

export const getUniverseAudienceReachQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getUniverseAudienceReachQueryKey(universeId),
    queryFn: async () => {
      const { data, error } = await coreContentClient.GET(
        '/v2/universe/{universeId}/audience-reach',
        {
          params: { path: { universeId } },
        },
      );
      if (error || !data) {
        return null;
      }
      return data;
    },
  });
};
