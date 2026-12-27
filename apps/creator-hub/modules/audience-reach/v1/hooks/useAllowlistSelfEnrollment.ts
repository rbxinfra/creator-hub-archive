import { useMutation, useQueryClient } from '@tanstack/react-query';
import coreContentClient from '@modules/clients/coreContent';
import { audienceReachQueryKey } from '../../v2/hooks/useUniverseAudienceReach';
import { universePublishEligibilityQueryKey } from './useUniversePublishEligibility';

const allowlistSelfEnrollmentEligibilityQueryKey = (universeId: number) =>
  ['coreContent', 'allowlistSelfEnrollmentEligibility', universeId] as const;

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
