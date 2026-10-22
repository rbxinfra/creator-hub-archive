import { useQuery } from '@tanstack/react-query';
import { getDevexEligibility } from '@modules/clients/devexEligibility';

export const getDevexEligibilityQueryKey = (userId?: number) =>
  ['devex', 'financialPolicyEligibility', userId] as const;

export function useGetDevexEligibility(userId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: getDevexEligibilityQueryKey(userId),
    queryFn: ({ signal }) => getDevexEligibility({ signal }),
    enabled: enabled && userId !== undefined,
    retry: false,
    staleTime: 0,
  });
}
