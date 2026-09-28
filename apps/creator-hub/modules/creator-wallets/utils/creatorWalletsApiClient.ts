import { CreatorWalletsApiError, type ListBeneficiariesOptions } from '@rbx/creator-wallets/core';
import creatorWalletsClient from '@modules/clients/creatorWallets';
import type {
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
  SaveBeneficiaryRequest,
  WalletBeneficiary,
} from '@modules/clients/creatorWallets';

export { CreatorWalletsApiError };

export function getOnboardingState(
  groupId?: string,
  init?: RequestInit,
): Promise<GetOnboardingStateResponse> {
  return creatorWalletsClient.getOnboardingState(groupId, init);
}

export function getWalletBalance(
  groupId?: string,
  init?: RequestInit,
): Promise<GetWalletBalanceResponse> {
  return creatorWalletsClient.getWalletBalance(groupId, init);
}

export function listBeneficiaries(
  groupId?: string,
  init?: RequestInit,
  options?: ListBeneficiariesOptions,
): Promise<ListBeneficiariesResponse> {
  return creatorWalletsClient.listBeneficiaries(groupId, init, options);
}

export function initializeKycEmbedding(
  request: InitializeKycEmbeddingRequest,
  groupId?: string,
): Promise<InitializeKycEmbeddingResponse> {
  return creatorWalletsClient.initializeKycEmbedding(request, groupId);
}

export function initializeKycRfiEmbedding(
  request: InitializeKycRfiEmbeddingRequest,
  groupId?: string,
): Promise<InitializeKycRfiEmbeddingResponse> {
  return creatorWalletsClient.initializeKycRfiEmbedding(request, groupId);
}

export function initializeBeneficiaryEmbedding(
  request: InitializeBeneficiaryEmbeddingRequest,
  groupId?: string,
): Promise<InitializeBeneficiaryEmbeddingResponse> {
  return creatorWalletsClient.initializeBeneficiaryEmbedding(request, groupId);
}

export function saveBeneficiary(
  request: SaveBeneficiaryRequest,
  groupId?: string,
): Promise<WalletBeneficiary> {
  return creatorWalletsClient.saveBeneficiary(request, groupId);
}

export function archiveBeneficiary(beneficiaryId: string, groupId?: string): Promise<object> {
  return creatorWalletsClient.archiveBeneficiary(beneficiaryId, groupId);
}

export function initiateWithdrawal(
  request: InitiateWithdrawalRequest,
  groupId?: string,
): Promise<InitiateWithdrawalResponse> {
  return creatorWalletsClient.initiateWithdrawal(request, groupId);
}
