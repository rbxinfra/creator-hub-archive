import { skipToken, useMutation, useQuery } from '@tanstack/react-query';
import developClient from '@modules/clients/develop';
import GenericBEDEV1Error from '@modules/clients/errors/GenericBEDEV1Error';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import type { TSetUniverseConfigurationArgs } from './universeApiRequest';
import { getUniverseConfiguration, setUniverseConfigurationV2 } from './universeApiRequest';

export const universeConfigurationQueryKey = (universeId?: number) =>
  ['universe', universeId] as const;

export const useGetUniverseConfiguration = (universeId?: number) => {
  return useQuery({
    queryKey: universeConfigurationQueryKey(universeId),
    queryFn: universeId ? () => getUniverseConfiguration(universeId) : skipToken,
  });
};

export const useSetUniverseConfigurationV2 = () => {
  return useMutation({
    mutationKey: ['universe', 'config'],
    mutationFn: async (args: TSetUniverseConfigurationArgs) => {
      try {
        return await setUniverseConfigurationV2(args);
      } catch (error) {
        const parsedError = await tryParseResponseError(error);
        if (parsedError) {
          throw new GenericBEDEV1Error(parsedError.code, parsedError.message);
        }
        throw error;
      }
    },
  });
};

export const useGetActivationEligibilityForUniverse = (universeId?: number) => {
  return useQuery({
    queryKey: ['universe', universeId, 'activationEligibility'],
    queryFn: async () => {
      if (!universeId) {
        return {};
      }
      return developClient.getActivationEligibilityForUniverse(universeId);
    },
    enabled: !!universeId,
  });
};

export const useGetActivationEligibilityForUser = () => {
  return useQuery({
    queryKey: ['user', 'activationEligibility'],
    queryFn: async () => {
      return developClient.getActivationEligibilityForUser();
    },
  });
};
