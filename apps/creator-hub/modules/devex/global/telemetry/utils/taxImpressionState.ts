import { TAX_ONBOARDING_INCOMPLETE } from '@modules/clients/devexEligibility';
import type { GetDevExInfoResponse } from '@modules/clients/economy';
import type { DevexEligibilityState } from '../../devex/hooks/useDevexEligibility';
import { isCashOutBlockedBySuspension } from '../../devex/utils/devexEligibility';
import { resolveTaxDocumentationStatusVariant } from '../../taxes/utils/taxDocumentationStatus';
import { mapTaxDocumentationStatusToTelemetryStatus } from '../../taxes/utils/taxTelemetry';
import type { DevexEligibilityTelemetry, TaxImpressionStatus } from './devexTelemetry';

export function getTaxStatusForImpression(status: string | undefined): TaxImpressionStatus {
  switch (status) {
    case 'TAX_ONBOARDING_STATUS_COMPLETE':
    case 'TAX_ONBOARDING_STATUS_ADDITIONAL_INFO_REQUIRED':
    case 'TAX_ONBOARDING_STATUS_CURING_REQUIRED':
    case 'TAX_ONBOARDING_STATUS_IN_REVIEW':
    case 'TAX_ONBOARDING_STATUS_NOT_STARTED':
    case 'TAX_ONBOARDING_STATUS_RESUBMISSION_REQUIRED':
      return mapTaxDocumentationStatusToTelemetryStatus(
        resolveTaxDocumentationStatusVariant(status),
      );
    case undefined:
    default:
      return 'unknown';
  }
}

export function getDevexEligibilityForImpression(
  eligibility: Extract<DevexEligibilityState, { isLoading: false }>,
  cashoutInfo: GetDevExInfoResponse,
): DevexEligibilityTelemetry {
  const taxBlocked =
    !eligibility.isCashOutAllowed && eligibility.ineligibilityReason === TAX_ONBOARDING_INCOMPLETE;
  const otherwiseAllowed =
    cashoutInfo.canProceedToCashout === true && !isCashOutBlockedBySuspension(cashoutInfo);

  let reason = 'none';
  if (!eligibility.isCashOutAllowed) {
    switch (eligibility.ineligibilityReason) {
      case TAX_ONBOARDING_INCOMPLETE:
        reason = 'tax_onboarding_incomplete';
        break;
      case 'DEV_EX_INELIGIBILITY_REASON_PLATFORM_PAUSED':
        reason = 'platform_paused';
        break;
      case 'DEV_EX_INELIGIBILITY_REASON_TIPALTI_ACCOUNT_NOT_PAYABLE':
        reason = 'tipalti_account_not_payable';
        break;
      case undefined:
      default:
        reason = 'other';
    }
  }

  return {
    cash_out_allowed: String(eligibility.isCashOutAllowed && otherwiseAllowed),
    tax_blocked: String(taxBlocked),
    blocked_only_by_tax: String(taxBlocked && otherwiseAllowed),
    otherwise_allowed: String(otherwiseAllowed),
    ineligibility_reason: reason,
  };
}
