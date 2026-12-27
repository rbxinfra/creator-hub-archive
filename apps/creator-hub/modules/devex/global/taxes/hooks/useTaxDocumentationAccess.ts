import { useFlag } from '@rbx/flags';
import { isTaxDocumentationEnabled } from '@generated/flags/devex';
import { isTaxDocumentationOpenToDevexEligible } from '@generated/flags/financialPlatform';
import { useGetDevExInfo } from '../../queries/useGetDevExInfo';
import { useGetTaxDevexStatus } from '../../queries/useGetTaxDevexStatus';

export function useTaxDocumentationAccess({ enabled = true }: { enabled?: boolean } = {}) {
  const { ready: isTaxDocumentationFlagReady, value: isTaxDocumentationFlagEnabled } =
    useFlag(isTaxDocumentationEnabled);
  const { ready: isEligibilityFlagReady, value: isEligibilityFlagEnabled } = useFlag(
    isTaxDocumentationOpenToDevexEligible,
  );
  // Luobu has no creator-tax service, so tax documentation is unreachable there and the status is
  // never requested. This also keeps the request from firing before the flag resolves.
  const isTaxDocumentationAvailable =
    enabled &&
    isTaxDocumentationFlagReady &&
    isTaxDocumentationFlagEnabled &&
    process.env.buildTarget === 'global';
  const { data: taxDevexStatus, isLoading: isTaxDevexStatusLoading } = useGetTaxDevexStatus({
    enabled: isTaxDocumentationAvailable,
  });
  const hasDevexed = taxDevexStatus?.hasDevexed === true;
  // Wait for history first: past cash-outs already grant access without an eligibility request.
  const isCashoutEligibilityEnabled =
    isTaxDocumentationAvailable &&
    isEligibilityFlagReady &&
    isEligibilityFlagEnabled &&
    !isTaxDevexStatusLoading &&
    !hasDevexed;
  const { data: devExInfo, isLoading: isDevExInfoLoading } = useGetDevExInfo({
    enabled: isCashoutEligibilityEnabled,
  });

  const isLoading =
    enabled &&
    (!isTaxDocumentationFlagReady ||
      !isEligibilityFlagReady ||
      (isCashoutEligibilityEnabled && isDevExInfoLoading) ||
      isTaxDevexStatusLoading);

  let canAccessTaxDocumentation = false;
  if (isTaxDocumentationAvailable) {
    if (isEligibilityFlagEnabled) {
      // isUserEligibleForDevEx in settings only means the info request succeeded; the response
      // can still disallow cashing out. First-time users must currently be allowed to cash out;
      // past cash-outs retain access to their tax documentation.
      canAccessTaxDocumentation = devExInfo?.canProceedToCashout === true || hasDevexed;
    } else {
      canAccessTaxDocumentation = hasDevexed;
    }
  }

  return {
    hasDevexed,
    canAccessTaxDocumentation: isLoading ? false : canAccessTaxDocumentation,
    isLoading,
  };
}
