import { useQuery } from '@tanstack/react-query';
import groupsClient from '@modules/clients/groups';

const STALE_TIME_MS = 5 * 60_000;
const GROUP_LOOKUP_BATCH_SIZE = 50;

export const getOwnedGroupsQueryKey = (userId: number | undefined, groupIds: number[]) =>
  ['groupsClient/getOwnedGroups', userId, groupIds] as const;

interface UseGetOwnedGroupsParams {
  userId: number | undefined;
  groupIds: number[];
  enabled?: boolean;
}

/**
 * Ownership is not a roleset, so groups a creator can apply as are resolved by matching each
 * group's owner instead of an owner role rank. The batched groups multiget keeps this to a couple
 * of requests even for creators who belong to the maximum number of groups.
 */
const useGetOwnedGroups = ({ userId, groupIds, enabled = true }: UseGetOwnedGroupsParams) => {
  return useQuery({
    queryKey: getOwnedGroupsQueryKey(userId, groupIds),
    queryFn: async () => {
      const batches: number[][] = [];
      for (let index = 0; index < groupIds.length; index += GROUP_LOOKUP_BATCH_SIZE) {
        batches.push(groupIds.slice(index, index + GROUP_LOOKUP_BATCH_SIZE));
      }

      const responses = await Promise.all(
        batches.map((batch) => groupsClient.getGroupsInfo(batch)),
      );
      const ownedGroupIds = new Set<number>();
      responses.forEach((response) => {
        response.data?.forEach((group) => {
          if (group.id != null && group.owner?.id === userId) {
            ownedGroupIds.add(group.id);
          }
        });
      });
      return groupIds.filter((groupId) => ownedGroupIds.has(groupId));
    },
    enabled: enabled && userId != null && groupIds.length > 0,
    staleTime: STALE_TIME_MS,
  });
};

export default useGetOwnedGroups;
