import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-age-verification-service';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const ageVerificationClient = createFetchClient({
  baseUrl: getBEDEV2ServiceBasePath('age-verification-service'),
  credentials: 'include',
});

export const fetchAgeVerificationStatus = async () => {
  const { data, error } = await ageVerificationClient.GET('/v1/age-verification/verified-age');
  if (error) {
    throw new Error('Failed to fetch age-verification status.', { cause: error });
  }
  return data;
};

export const getAgeVerificationQueryOptions = () =>
  queryOptions({
    queryKey: ['verifiedAge'],
    queryFn: fetchAgeVerificationStatus,
  });
