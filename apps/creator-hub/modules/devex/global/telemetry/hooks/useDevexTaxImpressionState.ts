import { useMemo } from 'react';
import { useDevexWithholdingRollout } from '../../cashOut/hooks/useDevexWithholdingEnabled';
import { useTaxDocumentationAccess } from '../../taxes/hooks/useTaxDocumentationAccess';
import { useGetTaxOnboardingStatus } from '../../taxes/queries/useGetTaxOnboardingStatus';
import type { TaxImpressionStatus } from '../utils/devexTelemetry';
import { getTaxStatusForImpression } from '../utils/taxImpressionState';

export function useDevexTaxImpressionState() {
  const { ready: isWithholdingReady, enabled: isWithholdingEnabled } = useDevexWithholdingRollout();
  const {
    canAccessTaxDocumentation,
    hasDevexed,
    isLoading: isAccessLoading,
  } = useTaxDocumentationAccess();
  const enabled = isWithholdingEnabled && canAccessTaxDocumentation;
  // The landing page and cash-out form own fetching; telemetry only observes their cache.
  const { data, isPending, isError } = useGetTaxOnboardingStatus({ enabled: false });

  const isReady = isWithholdingReady && !isAccessLoading && !(enabled && isPending);

  let taxStatus: TaxImpressionStatus = 'not_requested';
  if (enabled) {
    taxStatus = isError ? 'unavailable' : getTaxStatusForImpression(data?.onboardingStatus);
  }

  return useMemo(
    () =>
      isReady
        ? {
            tax_status: taxStatus,
            treaty_eligible: String(taxStatus === 'additional_info_needed'),
            withholding_enabled: String(isWithholdingEnabled),
            tax_documentation_access: String(canAccessTaxDocumentation),
            has_devexed: String(hasDevexed),
          }
        : undefined,
    [isReady, taxStatus, isWithholdingEnabled, canAccessTaxDocumentation, hasDevexed],
  );
}
