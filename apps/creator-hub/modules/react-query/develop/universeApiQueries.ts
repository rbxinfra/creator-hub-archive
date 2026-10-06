import { skipToken, useQuery } from '@tanstack/react-query';
import developClient from '@modules/clients/develop';
import { getUniverseConfiguration } from './universeApiRequest';

export const universeConfigurationQueryKey = (universeId?: number) =>
  ['universe', universeId] as const;

export const useGetUniverseConfiguration = (universeId?: number) => {
  return useQuery({
    queryKey: universeConfigurationQueryKey(universeId),
    queryFn: universeId ? () => getUniverseConfiguration(universeId) : skipToken,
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
