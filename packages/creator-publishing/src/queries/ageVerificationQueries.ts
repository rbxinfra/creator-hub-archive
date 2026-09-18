import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-user-settings-api';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const userSettingsClient = createFetchClient({
  baseUrl: getBEDEV2ServiceBasePath('user-settings-api'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getAgeGroupInsightsQueryKey = () => ['accountInsights', 'ageGroup'] as const;

export const isAgeGroupChecked = (data: unknown): boolean => {
  if (typeof data !== 'object' || data === null || !('isChecked' in data)) {
    return false;
  }
  return data.isChecked === true;
};

export const fetchAgeVerificationStatus = async (): Promise<unknown> => {
  const { data, error } = await userSettingsClient.GET('/v1/account-insights/age-group');
  if (error) {
    throw new Error('Failed to fetch age-group insights.', { cause: error });
  }
  return data;
};

export const getAgeVerificationQueryOptions = () =>
  queryOptions({
    queryKey: getAgeGroupInsightsQueryKey(),
    queryFn: fetchAgeVerificationStatus,
  });
