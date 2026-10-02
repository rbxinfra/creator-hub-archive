import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-core-content-api';
import type { GetUniverseAgeEstimationStatusResponse } from '@rbx/client-core-content-api/v1';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const getCoreContentClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV2ServiceBasePath('core-content'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getUniverseAudienceReachQueryKey = (universeId: number) =>
  ['coreContent', 'audienceReach', universeId] as const;

const fetchUniverseAudienceReach = async (universeId: number) => {
  const { data, error, response } = await getCoreContentClient().GET(
    '/v2/universe/{universeId}/audience-reach',
    {
      params: { path: { universeId } },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch universe audience reach.', error, response);
  }
  return data;
};

/** Audience reach as returned by the API, with dates as ISO strings. */
export type TUniverseAudienceReach = NonNullable<
  Awaited<ReturnType<typeof fetchUniverseAudienceReach>>
>;

export const getUniverseAudienceReachQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getUniverseAudienceReachQueryKey(universeId),
    queryFn: async () => fetchUniverseAudienceReach(universeId),
  });
};

export type TUniverseAgeEstimationStatus = GetUniverseAgeEstimationStatusResponse;

export const getUniverseAgeEstimationStatusQueryKey = (universeId: number) =>
  ['coreContent', 'ageEstimationStatus', universeId] as const;

export const isAgeEstimationVerified = (data: TUniverseAgeEstimationStatus | undefined): boolean =>
  data?.isAgeEstimationVerified === true;

export const fetchUniverseAgeEstimationStatus = async (
  universeId: number,
): Promise<TUniverseAgeEstimationStatus> => {
  const { data, error, response } = await getCoreContentClient().GET(
    '/v2/universe/{universeId}/age-estimation-status',
    {
      params: { path: { universeId } },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch universe age estimation status.', error, response);
  }
  return data;
};

export const getUniverseAgeEstimationStatusQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getUniverseAgeEstimationStatusQueryKey(universeId),
    queryFn: () => fetchUniverseAgeEstimationStatus(universeId),
  });
