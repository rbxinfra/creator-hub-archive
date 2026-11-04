import { useCallback, useMemo } from 'react';
import { useDebounce } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import { useGetDevexWithholding } from '../../queries/useGetDevexWithholding';
import { useTaxDocumentationAccess } from '../../taxes/hooks/useTaxDocumentationAccess';
import { useGetTaxOnboardingStatus } from '../../taxes/queries/useGetTaxOnboardingStatus';
import { resolveTaxDocumentationStatusVariant } from '../../taxes/utils/taxDocumentationStatus';
import type { DevexWatermarkAllocation } from '../utils/devexWatermarkUtil';
import { toDevexUsdAmountMicro } from '../utils/devexWithholding';
import { useDevexWithholdingEnabled } from './useDevexWithholdingEnabled';

type CashOutWithholdingParams = {
  robuxAmount: number;
  minRobuxAmount: number;
  maxRobuxAmount: number;
  fiatAllocation: DevexWatermarkAllocation | null;
};

const WITHHOLDING_DEBOUNCE_MS = 300;

export function useCashOutWithholding({
  robuxAmount,
  minRobuxAmount,
  maxRobuxAmount,
  fiatAllocation,
}: CashOutWithholdingParams) {
  const { user } = useAuthentication();
  const showWithholding = useDevexWithholdingEnabled();
  const { canAccessTaxDocumentation } = useTaxDocumentationAccess();
  const { data: taxOnboardingStatus, isError: isTaxStatusUnavailable } = useGetTaxOnboardingStatus({
    enabled: showWithholding && canAccessTaxDocumentation,
  });
  const isTreatyEligible =
    canAccessTaxDocumentation &&
    !isTaxStatusUnavailable &&
    resolveTaxDocumentationStatusVariant(taxOnboardingStatus?.onboardingStatus) ===
      'additionalInfoNeeded';

  const usdAmountMicro =
    fiatAllocation === null ? undefined : toDevexUsdAmountMicro(fiatAllocation.totalUsd);
  const withholdingAmount = useMemo(
    () => ({ robuxAmount, usdAmountMicro }),
    [robuxAmount, usdAmountMicro],
  );
  const debouncedWithholdingAmount = useDebounce(withholdingAmount, WITHHOLDING_DEBOUNCE_MS);
  const isWithholdingAmountSettled = withholdingAmount === debouncedWithholdingAmount;
  const canEstimateWithholding =
    showWithholding &&
    robuxAmount >= minRobuxAmount &&
    robuxAmount <= maxRobuxAmount &&
    fiatAllocation?.totalRobux === robuxAmount &&
    fiatAllocation.totalUsd > 0;

  const {
    estimate: withholdingEstimate,
    isLoading: isWithholdingQueryLoading,
    error: withholdingError,
    refetch: refetchWithholding,
  } = useGetDevexWithholding({
    userId: user?.id,
    ...debouncedWithholdingAmount,
    // Clear stale deductions and abort requests as soon as the live amount changes.
    enabled: canEstimateWithholding && isWithholdingAmountSettled,
  });
  const isWithholdingLoading =
    canEstimateWithholding && (!isWithholdingAmountSettled || isWithholdingQueryLoading);
  const retryWithholding = useCallback(() => {
    void refetchWithholding();
  }, [refetchWithholding]);

  return {
    showWithholding,
    isTreatyEligible,
    withholdingEstimate,
    isWithholdingLoading,
    withholdingError,
    retryWithholding,
  };
}
