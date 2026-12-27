import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-universes-api';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const getUniversesClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV2ServiceBasePath('universes'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getPlacePublishStatusQueryOptions = (placeId: number) =>
  queryOptions({
    queryKey: ['universes', 'placePublishStatus', placeId],
    queryFn: async () => {
      const { data, error, response } = await getUniversesClient().GET(
        '/v1/places/{placeId}/publish-status',
        {
          params: { path: { placeId } },
        },
      );
      if (error || data?.hasPublishedVersion === undefined) {
        throw createQueryError('Failed to fetch place publish status.', error, response);
      }
      return data.hasPublishedVersion;
    },
  });
