import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GetAllowlistSelfEnrollmentEligibilityResponse } from '@rbx/client-core-content-api/v1';
import coreContentClient from '@modules/clients/coreContent';
import { audienceReachQueryKey } from '../../v2/hooks/useUniverseAudienceReach';
import { universePublishEligibilityQueryKey } from './useUniversePublishEligibility';

export const allowlistSelfEnrollmentEligibilityQueryKey = (universeId: number) =>
  ['coreContent', 'allowlistSelfEnrollmentEligibility', universeId] as const;

export const useAllowlistSelfEnrollmentEligibility = (universeId: number) => {
  return useQuery({
    queryKey: allowlistSelfEnrollmentEligibilityQueryKey(universeId),
    queryFn: (): Promise<GetAllowlistSelfEnrollmentEligibilityResponse> =>
      coreContentClient.coreContentGetAllowlistSelfEnrollmentEligibility({ universeId }),
    enabled: !!universeId,
    // Do not retry: failures must not delay the pay/refund fee-card path (treat as not eligible).
    retry: false,
  });
};

export const useEnrollAllowlistSelfEnrollment = (universeId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      coreContentClient.coreContentEnrollAllowlistSelfEnrollment({
        coreContentEnrollAllowlistSelfEnrollmentRequest: { universeId },
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: allowlistSelfEnrollmentEligibilityQueryKey(universeId),
        }),
        queryClient.invalidateQueries({
          queryKey: universePublishEligibilityQueryKey(universeId),
        }),
        queryClient.invalidateQueries({ queryKey: audienceReachQueryKey(universeId) }),
      ]);
    },
  });
};
