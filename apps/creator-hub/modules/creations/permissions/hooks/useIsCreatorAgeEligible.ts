import { useQuery } from '@tanstack/react-query';
import coreContentClient from '@modules/clients/coreContent';

const getAgeEstimationStatusQueryKey = (universeId: number) =>
  ['permissions.earlyTesters.ageEstimationStatus', universeId] as const;

export function useIsCreatorAgeEligible(universeId: number | undefined) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: getAgeEstimationStatusQueryKey(universeId ?? 0),
    enabled: universeId != null,
    queryFn: async () => {
      if (universeId == null) {
        return null;
      }
      return coreContentClient.coreContentGetUniverseAgeEstimationStatus({
        universeId,
      });
    },
  });

  return {
    eligibilityResponse: data ?? null,
    isLoading,
    isError,
    refetch,
  };
}
