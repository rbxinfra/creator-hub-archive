import { useQuery } from '@tanstack/react-query';
import groupsClient from '@modules/clients/groups';
import usersClient from '@modules/clients/users';
import CreatorType from '@modules/miscellaneous/common/enums/Creator';
import { GET_CREATOR_VERIFIED_BADGE_QUERY_KEY } from '../queryKeys';

interface UseCreatorVerifiedBadgeQueryParams {
  creatorType?: CreatorType;
  creatorId?: number;
  /** Skip the lookup when the caller already knows the badge state. */
  enabled?: boolean;
}

/**
 * Reads a user or group's verification badge when the caller's payload does not already include it,
 * such as a develop-api universe.
 */
export const useCreatorVerifiedBadgeQuery = ({
  creatorType,
  creatorId,
  enabled = true,
}: UseCreatorVerifiedBadgeQueryParams) => {
  const canLookUp =
    enabled &&
    creatorId != null &&
    creatorId > 0 &&
    (creatorType === CreatorType.User || creatorType === CreatorType.Group);

  return useQuery({
    queryKey: GET_CREATOR_VERIFIED_BADGE_QUERY_KEY(creatorType, creatorId),
    queryFn: async (): Promise<boolean> => {
      if (creatorType === CreatorType.User && creatorId != null) {
        const user = await usersClient.getUserById(creatorId);
        return user?.hasVerifiedBadge === true;
      }
      if (creatorType === CreatorType.Group && creatorId != null) {
        const group = await groupsClient.getGroupInfo(creatorId);
        return group?.hasVerifiedBadge === true;
      }
      return false;
    },
    enabled: canLookUp,
    staleTime: 5 * 60 * 1000,
  });
};

export default useCreatorVerifiedBadgeQuery;
