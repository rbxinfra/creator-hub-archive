import { queryOptions, skipToken } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-users';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const usersClient = createFetchClient({
  baseUrl: getBEDEV1ServiceBasePath('users'),
  credentials: 'include',
  enableMrRouter: true,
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
            const { data, error } = await usersClient.POST('/v1/users', {
              body: { userIds },
            });
            if (error) {
              throw new Error('Failed to fetch users by ids.', { cause: error });
            }
            return data;
          }
        : skipToken,
  });
