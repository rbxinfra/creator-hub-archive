import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { devexFinancialPolicyRolloutPercentage } from '@generated/flags/financialPlatform';
import { useAuthentication } from '@modules/authentication/providers';
import { useGetDevexEligibility } from '../../queries/useGetDevexEligibility';
import { isUserInDevexFinancialPolicyRollout } from '../utils/isUserInDevexFinancialPolicyRollout';

export type DevexEligibilityState =
  | { isLoading: true }
  | {
      isLoading: false;
      isCashOutAllowed: boolean;
      ineligibilityReason?: string;
      isUnavailable: boolean;
    };

export function useDevexEligibility(): { state: DevexEligibilityState } {
  const { user } = useAuthentication();
  const { ready, value: percentage } = useFlag(devexFinancialPolicyRolloutPercentage);
  const isGlobal = process.env.buildTarget === 'global';
  const devexFinancialPolicyEnabled =
    isGlobal && isUserInDevexFinancialPolicyRollout(user?.id, percentage ?? 0);
  const query = useGetDevexEligibility(user?.id, ready && devexFinancialPolicyEnabled);
  const isLoading =
    isGlobal &&
    (!ready ||
      (percentage > 0 && user?.id === undefined) ||
      (devexFinancialPolicyEnabled && query.isPending));

  return useMemo<{ state: DevexEligibilityState }>(() => {
    if (isLoading) {
      return { state: { isLoading: true } };
    }

    // A failed background refresh keeps the last decision so an open form stays mounted.
    return {
      state: {
        isLoading: false,
        isCashOutAllowed: !devexFinancialPolicyEnabled || query.data?.isEligible === true,
        ineligibilityReason: devexFinancialPolicyEnabled
          ? query.data?.ineligibilityReason
          : undefined,
        isUnavailable: devexFinancialPolicyEnabled && query.isError && query.data === undefined,
      },
    };
  }, [isLoading, devexFinancialPolicyEnabled, query.data, query.isError]);
}
