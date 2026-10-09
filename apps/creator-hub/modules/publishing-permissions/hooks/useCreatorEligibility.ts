import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { GetCreatorEligibilityResponse } from '@rbx/client-core-content-api/v1';
import { useAuthentication } from '@modules/authentication/providers';
import coreContentClient from '@modules/clients/coreContent';

export const creatorEligibilityQueryKeyPrefix = ['creatorEligibility'] as const;

const creatorEligibilityQueryKey = (userId?: number) =>
  [...creatorEligibilityQueryKeyPrefix, userId ?? null] as const;

interface UseCreatorEligibilityOptions {
  overrideUserId?: number;
  isReady?: boolean;
  /** Polls in the background too, since the creator verifies in another tab. */
  refetchInterval?: UseQueryOptions<GetCreatorEligibilityResponse>['refetchInterval'];
}

export const useCreatorEligibility = ({
  overrideUserId,
  isReady = true,
  refetchInterval = false,
}: UseCreatorEligibilityOptions = {}) => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const effectiveUserId = overrideUserId ?? userId;

  return useQuery({
    queryKey: creatorEligibilityQueryKey(effectiveUserId),
    queryFn: async (): Promise<GetCreatorEligibilityResponse> =>
      coreContentClient.coreContentGetCreatorEligibility({
        // oxlint-disable-next-line typescript/no-non-null-assertion -- enabled guarantees effectiveUserId
        userId: effectiveUserId!,
      }),
    enabled: isReady && !!effectiveUserId,
    refetchInterval,
    refetchIntervalInBackground: true,
  });
};
