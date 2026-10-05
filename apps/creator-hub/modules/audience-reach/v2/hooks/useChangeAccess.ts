import { useMutation, useQueryClient } from '@tanstack/react-query';
import { universeConfigurationQueryKeys } from '@rbx/creator-publishing/Publishing';
import developClient from '@modules/clients/develop';
import { isPrivateAudienceSelection } from '@modules/creations/basicSettings/components/AudienceControls/audienceValidation';
import type { Audience } from '@modules/creations/common/audiences';
import { universeConfigurationQueryKey } from '@modules/react-query/develop/universeApiQueries';
import { getExperienceReleaseStatusQueryKeys } from '@modules/react-query/experience-releases/experienceReleasesQueries';
import { audienceReachQueryKey } from './useUniverseAudienceReach';

const patchUniverseAudiences = (universeId: number, audiences: Audience[]) =>
  developClient.setUniverseConfigurationV2(
    universeId,
    undefined, // name
    undefined, // description
    undefined, // isStudioAccessToApisAllowed
    undefined, // isMeshTextureApiAccessAllowed
    undefined, // allowPrivateServers
    undefined, // privateServerPrice
    undefined, // isFriendsOnly
    undefined, // playableDevices
    undefined, // isForSale
    undefined, // price
    undefined, // fiatBasePriceId
    undefined, // fiatProductChangeType
    audiences,
  );

export const useChangeAccess = (universeId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (audiences: Audience[]) => {
      if (isPrivateAudienceSelection(audiences)) {
        await developClient.deactivateGame(universeId);
        await patchUniverseAudiences(universeId, audiences);
      } else {
        await patchUniverseAudiences(universeId, audiences);
        await developClient.activateGame(universeId);
      }
    },
    onSuccess: async () => {
      const experienceReleaseQueryKeys = getExperienceReleaseStatusQueryKeys(universeId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: universeConfigurationQueryKey(universeId) }),
        queryClient.invalidateQueries({
          queryKey: universeConfigurationQueryKeys.byUniverse(universeId),
        }),
        queryClient.invalidateQueries({ queryKey: audienceReachQueryKey(universeId) }),
        ...experienceReleaseQueryKeys.map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ]);
    },
  });
};
