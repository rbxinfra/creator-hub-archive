import { useQuery } from '@tanstack/react-query';
import { CreatorHomeClient } from '@modules/clients/creatorHome';
import Creator from '@modules/miscellaneous/common/enums/Creator';

export const getCreatorHubFeaturesQueryKey = (creatorId: string, creatorType: Creator) =>
  ['creatorHome', 'features', creatorType, creatorId] as const;

const useGetCreatorHubFeatures = (creatorId: string, creatorType: Creator, enabled: boolean) =>
  useQuery({
    queryKey: getCreatorHubFeaturesQueryKey(creatorId, creatorType),
    queryFn: ({ signal }) =>
      creatorType === Creator.User
        ? CreatorHomeClient.creatorHomeContentApi.creatorHomeContentGetCreatorHubFeaturesByUser(
            { userId: Number(creatorId) },
            { signal },
          )
        : CreatorHomeClient.creatorHomeContentApi.creatorHomeContentGetCreatorHubFeaturesByGroup(
            { groupId: Number(creatorId) },
            { signal },
          ),
    enabled,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export default useGetCreatorHubFeatures;
