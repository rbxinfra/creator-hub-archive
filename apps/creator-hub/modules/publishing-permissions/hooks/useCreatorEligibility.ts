import { skipToken, useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { GetCreatorEligibilityResponse } from '@rbx/client-core-content-api/v1';
import { useAuthentication } from '@modules/authentication/providers';
import coreContentClient from '@modules/clients/coreContent';

export const creatorEligibilityQueryKeyPrefix = ['creatorEligibility'] as const;

const creatorEligibilityQueryKey = (userId?: number) =>
  [...creatorEligibilityQueryKeyPrefix, userId ?? null] as const;

interface UseCreatorEligibilityOptions {
  overrideUserId?: number;
  isReady?: boolean;
  /** Rechecks when the tab regains focus, for steps the creator finishes in another tab. */
  refetchOnWindowFocus?: UseQueryOptions<GetCreatorEligibilityResponse>['refetchOnWindowFocus'];
}

export const useCreatorEligibility = ({
  overrideUserId,
  isReady = true,
  refetchOnWindowFocus = false,
}: UseCreatorEligibilityOptions = {}) => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const effectiveUserId = overrideUserId ?? userId;

  return useQuery({
    queryKey: creatorEligibilityQueryKey(effectiveUserId),
    queryFn:
      effectiveUserId !== undefined
        ? async (): Promise<GetCreatorEligibilityResponse> =>
            coreContentClient.coreContentGetCreatorEligibility({
              userId: effectiveUserId,
            })
        : skipToken,
    enabled: isReady && !!effectiveUserId,
    refetchOnWindowFocus,
  });
};
