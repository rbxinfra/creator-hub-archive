import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { GetUniverseCreatorEligibilityResponse } from '@rbx/client-core-content-api/v1';
import coreContentClient from '@modules/clients/coreContent';
import { TransientQueryRetry, transientQueryRetryDelay } from '../constants/audienceReachConstants';

const universeCreatorEligibilityQueryKey = (universeId: number) =>
  ['coreContent', 'universeCreatorEligibility', universeId] as const;

interface UseUniverseCreatorEligibilityOptions {
  /** Rechecks when the tab regains focus, for steps the owner finishes in another tab. */
  refetchOnWindowFocus?: UseQueryOptions<GetUniverseCreatorEligibilityResponse>['refetchOnWindowFocus'];
}

export const useUniverseCreatorEligibility = (
  universeId: number,
  { refetchOnWindowFocus = false }: UseUniverseCreatorEligibilityOptions = {},
) => {
  return useQuery({
    queryKey: universeCreatorEligibilityQueryKey(universeId),
    queryFn: (): Promise<GetUniverseCreatorEligibilityResponse> =>
      coreContentClient.coreContentGetUniverseCreatorEligibility({ universeId }),
    enabled: !!universeId,
    retry: TransientQueryRetry,
    retryDelay: transientQueryRetryDelay,
    refetchOnWindowFocus,
  });
};
