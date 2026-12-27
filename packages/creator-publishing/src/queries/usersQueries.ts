import { queryOptions, skipToken } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-users';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getUsersClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('users'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getAuthenticatedUserQueryKey = () => ['authenticatedUser'] as const;

export const fetchAuthenticatedUser = async () => {
  const { data, error, response } = await getUsersClient().GET('/v1/users/authenticated');
  if (error) {
    throw createQueryError('Failed to fetch authenticated user.', error, response);
  }
  return data;
};

export const getAuthenticatedUserQueryOptions = () =>
  queryOptions({
    queryKey: getAuthenticatedUserQueryKey(),
    queryFn: fetchAuthenticatedUser,
  });

export const getUsersByIdsQueryKey = (userIds: Array<number>) =>
  ['userProfiles', 'usersByIds', userIds] as const;

/**
 * Query options for fetching the Display Name and username for a set of user IDs.
 */
export const getUsersByIdsQueryOptions = (userIds: Array<number>) =>
  queryOptions({
    queryKey: getUsersByIdsQueryKey(userIds),
    queryFn:
      userIds.length > 0
        ? async () => {
            const { data, error, response } = await getUsersClient().POST('/v1/users', {
              body: { userIds },
            });
            if (error) {
              throw createQueryError('Failed to fetch users by ids.', error, response);
            }
            return data;
          }
        : skipToken,
  });
