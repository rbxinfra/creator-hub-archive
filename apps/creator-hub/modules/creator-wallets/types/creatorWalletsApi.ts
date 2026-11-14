import {
  BirthdateRequirementStatus,
  CreatorWalletSanctionsScreeningStatus,
} from '@rbx/creator-wallets/core';
import type {
  CreatorWalletOnboardingState,
  CreatorWalletSanctionsScreening,
  EmailVerificationStatus,
  OnboardingDraft,
} from '@rbx/creator-wallets/core';
import { AcceptedOnboardingTermsVersion } from '../consts/onboardingTerms';

export type {
  AcceptOnboardingTermsRequest,
  CreatorWalletBalance,
  CreatorWalletId,
  CreatorWalletOnboardingState,
  CreatorWalletSanctionsScreening,
  Eligible,
  EmailVerificationStatus,
  GetOnboardingRequirementsResponse,
  GetOnboardingStateResponse,
  GetWalletBalanceResponse,
  InitializeBeneficiaryEmbeddingRequest,
  InitializeBeneficiaryEmbeddingResponse,
  InitializeKycEmbeddingRequest,
  InitializeKycEmbeddingResponse,
  InitializeKycRfiEmbeddingRequest,
  InitializeKycRfiEmbeddingResponse,
  InitiateWithdrawalRequest,
  InitiateWithdrawalResponse,
  ListBeneficiariesResponse,
  MoneyAttos,
  OnboardingDraft,
  OnboardingEligibility,
  OnboardingRequestedForInformation,
  OnboardingRequirements,
  SaveBeneficiaryRequest,
  SelectOnboardingAccountTypeRequest,
  WalletBeneficiary,
  WalletTarget,
} from '@rbx/creator-wallets/core';

export {
  AgeGroup,
  AnnouncedOnboardingOutcome,
  BirthdateRequirementStatus,
  CreatorWalletSanctionsScreeningStatus,
  KycPrerequisite,
  moneyAttosToNumber,
  numberToMoneyAttos,
  OnboardingAccountType,
} from '@rbx/creator-wallets/core';

export type OnboardingStatus =
  | 'notStarted'
  | 'accountOnboardingInitiated'
  | 'underReview'
  | 'requestedForInformation'
  | 'accountCreated'
  | 'verified'
  | 'rejected';

/** Statuses whose wallet exists; onboarding is finished for these. */
export function isWalletAccountOpen(status: OnboardingStatus | null): boolean {
  return status === 'accountCreated' || status === 'verified';
}

/** Statuses of an application whose KYC has been submitted and not rejected. */
export function isKycSubmitted(status: OnboardingStatus | null): boolean {
  return (
    status === 'underReview' || status === 'requestedForInformation' || isWalletAccountOpen(status)
  );
}

export function getOnboardingStatus(state: CreatorWalletOnboardingState): OnboardingStatus | null {
  if (state.notStarted !== undefined) {
    return 'notStarted';
  }
  if (state.accountOnboardingInitiated !== undefined) {
    return 'accountOnboardingInitiated';
  }
  if (state.underReview !== undefined) {
    return 'underReview';
  }
  if (state.requestedForInformation !== undefined) {
    return 'requestedForInformation';
  }
  if (state.verified !== undefined) {
    return 'verified';
  }
  if (state.accountCreated !== undefined) {
    return 'accountCreated';
  }
  if (state.rejected !== undefined) {
    return 'rejected';
  }
  return null;
}

export function isEmailVerificationConfirmed(status: EmailVerificationStatus | undefined): boolean {
  return typeof status?.verifiedEmail === 'string';
}

export function isBirthdateEligible(status: BirthdateRequirementStatus | undefined): boolean {
  return (
    status === BirthdateRequirementStatus.EligibleEditable ||
    status === BirthdateRequirementStatus.EligibleLocked
  );
}

export function isSanctionsScreeningClear(
  screening: CreatorWalletSanctionsScreening | undefined,
): boolean {
  return screening?.status === CreatorWalletSanctionsScreeningStatus.Clear;
}

const RescreenStatuses: ReadonlySet<CreatorWalletSanctionsScreeningStatus | undefined> = new Set([
  CreatorWalletSanctionsScreeningStatus.Starting,
  CreatorWalletSanctionsScreeningStatus.ActionRequired,
  CreatorWalletSanctionsScreeningStatus.InReview,
]);

/**
 * Financial Platform re-screens a creator who already has a decision when their verified legal name does not match
 * it, and the creator must add information in Persona. The status keeps reporting the existing decision meanwhile.
 */
export function isIdentityRfiRequired(
  screening: CreatorWalletSanctionsScreening | undefined,
): boolean {
  return (
    screening?.isRescreen === true &&
    screening.status !== CreatorWalletSanctionsScreeningStatus.Blocked
  );
}

/**
 * A re-screen the creator can be sent to. One without `rescreenStatus` comes from a backend that cannot resume it, so
 * Persona would never launch.
 */
export function isIdentityRfiAvailable(
  screening: CreatorWalletSanctionsScreening | undefined,
): boolean {
  return isIdentityRfiRequired(screening) && RescreenStatuses.has(screening?.rescreenStatus);
}

/** The creator submitted the requested legal name information and Financial Platform is reviewing it. */
export function isIdentityRfiInReview(
  screening: CreatorWalletSanctionsScreening | undefined,
): boolean {
  return (
    isIdentityRfiAvailable(screening) &&
    screening?.rescreenStatus === CreatorWalletSanctionsScreeningStatus.InReview
  );
}

/** The creator still has to add the requested legal name information. */
export function isIdentityRfiActionRequired(
  screening: CreatorWalletSanctionsScreening | undefined,
): boolean {
  return isIdentityRfiAvailable(screening) && !isIdentityRfiInReview(screening);
}

/** A draft that accepted older documents must accept the current ones before the KYC gate lets it through. */
export function hasAcceptedOnboardingTerms(draft: OnboardingDraft | undefined): boolean {
  return draft?.acceptedTermsVersion === AcceptedOnboardingTermsVersion;
}
