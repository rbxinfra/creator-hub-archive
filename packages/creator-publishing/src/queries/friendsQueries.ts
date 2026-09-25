import { queryOptions, skipToken } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-friends';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getFriendsClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('friends'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getSearchUserFriendsQueryKey = (userId: number, query: string) =>
  ['searchUserFriends', userId, query] as const;

/**
 * Query options for searching the friend list of the given user (not necessarily the authenticated
 * user) by keyword. Returns a cursored page of friend results; each result exposes the friend's `id`.
 */
export const getSearchUserFriendsQueryOptions = (userId: number, query: string) =>
  queryOptions({
    queryKey: getSearchUserFriendsQueryKey(userId, query),
    queryFn:
      userId > 0
        ? async () => {
            const { data, error, response } = await getFriendsClient().GET(
              '/v1/users/{userId}/friends/search',
              {
                params: { path: { userId }, query: { query } },
              },
            );
            if (error) {
              throw createQueryError('Failed to search user friends.', error, response);
            }
            return data;
          }
        : skipToken,
  });
