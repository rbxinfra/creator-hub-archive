import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const getRightsFeatureTimeoutInterventionKey = 'rightsClient/getRightsFeatureTimeoutIntervention';

export const useGetRightsFeatureTimeoutIntervention = (feature: string, accountId?: string) => {
  const response = useQuery({
    queryKey: [getRightsFeatureTimeoutInterventionKey, accountId],
    enabled: Boolean(accountId && feature),
    queryFn: async () => {
      if (!accountId || !feature) {
        return undefined;
      }
      return rightsClient.getFeatureTimeoutIntervention({
        accountId,
        feature,
      });
    },
    // we treat the data as valid for 5 seconds, during which we don't need to refetch
    staleTime: 5 * 1000,
  });

  return {
    intervention: response.data,
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
    ...response,
  };
};

export const RMCreateClaimFeatureName = 'rights_management_create_claim';
