import { queryOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-groups';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getGroupsClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('groups'),
  credentials: 'include',
  enableMrRouter: true,
});

// Group-owned experiences report the group as their creator, so the owning user has to be resolved
// separately before the playtest invite (which is scoped to a user's friends) can target anyone.
export const getGroupOwnerQueryOptions = (groupId: number) => {
  return queryOptions({
    queryKey: ['groupOwner', groupId],
    queryFn: async () => {
      const { data, error, response } = await getGroupsClient().GET('/v1/groups/{groupId}', {
        params: { path: { groupId } },
      });
      if (error) {
        throw createQueryError('Failed to fetch group details.', error, response);
      }
      return data?.owner?.userId ?? null;
    },
  });
};
