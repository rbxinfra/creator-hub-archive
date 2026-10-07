import { getUnmetKycPrerequisites, type ListBeneficiariesOptions } from '@rbx/creator-wallets/core';
import creatorWalletsClient from '@modules/clients/creatorWallets';
import type {
  GetOnboardingRequirementsResponse,
  GetOnboardingStateResponse,
  ListBeneficiariesResponse,
} from '@modules/clients/creatorWallets';

export { getUnmetKycPrerequisites };

export function getOnboardingState(
  groupId?: string,
  init?: RequestInit,
): Promise<GetOnboardingStateResponse> {
  return creatorWalletsClient.getOnboardingState(groupId, init);
}

export function getOnboardingRequirements(
  init?: RequestInit,
): Promise<GetOnboardingRequirementsResponse> {
  return creatorWalletsClient.getOnboardingRequirements(init);
}

export function listBeneficiaries(
  groupId?: string,
  init?: RequestInit,
  options?: ListBeneficiariesOptions,
): Promise<ListBeneficiariesResponse> {
  return creatorWalletsClient.listBeneficiaries(groupId, init, options);
}
