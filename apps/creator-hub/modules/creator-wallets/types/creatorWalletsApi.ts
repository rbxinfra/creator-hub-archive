import type { AgeGroup as ApiAgeGroupValue } from '@rbx/creator-wallets/core';
import { AgeGroup as ApiAgeGroup } from '@rbx/creator-wallets/core';
import type {
  CreatorWalletOnboardingState,
  EmailVerificationStatus,
} from '@rbx/creator-wallets/core';

export type {
  CreatorWalletBalance,
  CreatorWalletId,
  CreatorWalletOnboardingState,
  Eligible,
  EmailVerificationStatus,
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
  OnboardingEligibility,
  OnboardingRequestedForInformation,
  SaveBeneficiaryRequest,
  WalletBeneficiary,
  WalletTarget,
} from '@rbx/creator-wallets/core';

export {
  AgeGroup,
  Currency,
  IneligibilityReason,
  moneyAttosToNumber,
  numberToMoneyAttos,
} from '@rbx/creator-wallets/core';

export type OnboardingStatus =
  | 'notStarted'
  | 'accountOnboardingInitiated'
  | 'underReview'
  | 'requestedForInformation'
  | 'accountCreated'
  | 'rejected';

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
  if (state.accountCreated !== undefined) {
    return 'accountCreated';
  }
  if (state.rejected !== undefined) {
    return 'rejected';
  }
  return null;
}

export function isAgeGroupBlockedFromKyc(ageGroup: ApiAgeGroupValue | undefined): boolean {
  if (ageGroup === undefined) {
    return false;
  }
  return ageGroup !== ApiAgeGroup.Adult && ageGroup !== ApiAgeGroup.NotVerified;
}

export function isEmailVerificationConfirmed(status: EmailVerificationStatus | undefined): boolean {
  return typeof status?.verifiedEmail === 'string';
}
