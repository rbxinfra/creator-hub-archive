import { useMutation, useQueryClient } from '@tanstack/react-query';
import developClient from '@modules/clients/develop';
import { isPrivateAudienceSelection } from '@modules/creations/basicSettings/components/AudienceControls/audienceValidation';
import type { Audience } from '@modules/creations/common/audiences';
import { universeConfigurationQueryKey } from '@modules/react-query/develop/universeApiQueries';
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
      const isGoingPrivate = isPrivateAudienceSelection(audiences);
      if (isGoingPrivate) {
        await developClient.deactivateGame(universeId);
        await patchUniverseAudiences(universeId, audiences);
        return;
      }
      await patchUniverseAudiences(universeId, audiences);
      await developClient.activateGame(universeId);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: universeConfigurationQueryKey(universeId) }),
        queryClient.invalidateQueries({ queryKey: audienceReachQueryKey(universeId) }),
      ]);
    },
  });
};
