import {
  BirthdateRequirementStatus,
  CreatorWalletSanctionsScreeningStatus,
} from '@rbx/creator-wallets/core';
import type {
  CreatorWalletOnboardingState,
  CreatorWalletSanctionsScreening,
  EmailVerificationStatus,
  OnboardingDraft,
  OnboardingRequirements,
} from '@rbx/creator-wallets/core';
import { AcceptedOnboardingTermsVersion } from '../consts/onboardingTerms';

export type {
  AcceptOnboardingTermsRequest,
  CreatorWalletBalance,
  CreatorWalletId,
  CreatorWalletOnboardingState,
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

/** Whether the server-checked requirements (birth date, email and sanctions screening) are met. */
export function areOnboardingRequirementsMet(
  requirements: OnboardingRequirements | undefined,
): boolean {
  return (
    isBirthdateEligible(requirements?.birthdateStatus) &&
    isEmailVerificationConfirmed(requirements?.emailVerificationStatus) &&
    isSanctionsScreeningClear(requirements?.sanctionsScreening)
  );
}

/** A draft that accepted older documents must accept the current ones before the KYC gate lets it through. */
export function hasAcceptedOnboardingTerms(draft: OnboardingDraft | undefined): boolean {
  return draft?.acceptedTermsVersion === AcceptedOnboardingTermsVersion;
}
