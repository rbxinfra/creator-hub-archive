/**
 * Transport seam for the package.
 *
 * In creator-hub the equivalent code read `process.env` at module scope to
 * build one shared `Configuration`. A published package cannot do that —
 * the two host apps resolve the Creator Wallets base path differently
 * (creator-hub via `getBEDEV2ServiceBasePath`, www via
 * `environmentUrls.apiGatewayUrl`) — so the host builds the client once
 * and hands it in through `CreatorWalletsProvider`.
 */

import {
  CreatorWalletsAPIApi,
  type InitializeBeneficiaryEmbeddingResponse as GeneratedInitializeBeneficiaryEmbeddingResponse,
  type SaveBeneficiaryResponse,
} from '@rbx/client-creator-wallets-api/v1';
import { Configuration, type ConfigurationParameters } from '@rbx/clients-core';
import { wrapError } from './errors';
import type {
  AcceptOnboardingTermsRequest,
  AcceptOnboardingTermsResponse,
  GetOnboardingRequirementsResponse,
  GetOnboardingStateResponse,
  GetWalletBalanceResponse,
  GetWalletEarningsEstimateResponse,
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
  SelectOnboardingAccountTypeRequest,
  SelectOnboardingAccountTypeResponse,
  WalletBeneficiary,
} from './types';

export interface CreatorWalletsClientOptions extends ConfigurationParameters {
  /** Fully-qualified origin + path of the Creator Wallets service. */
  basePath: string;
  /**
   * Optional escape hatch used when `InitializeKycEmbedding` is
   * unreachable — creator-hub wires this to a direct-to-Airwallex call so
   * the embedded KYC flow still mounts on sitetest, where the gateway
   * fails CORS preflight. Left unset the original error propagates.
   */
  kycEmbeddingFallback?: (codeChallenge: string) => Promise<InitializeKycEmbeddingResponse>;
}

export interface ListBeneficiariesOptions {
  /** Also return archived beneficiaries, e.g. to label past withdrawals. They have no transfer fee. */
  includeArchived?: boolean;
}

export interface CreatorWalletsClient {
  getOnboardingState(groupId?: string, init?: RequestInit): Promise<GetOnboardingStateResponse>;
  /** The onboarding draft endpoints exist only for the signed-in user's own wallet. */
  getOnboardingRequirements(init?: RequestInit): Promise<GetOnboardingRequirementsResponse>;
  selectOnboardingAccountType(
    request: SelectOnboardingAccountTypeRequest,
  ): Promise<SelectOnboardingAccountTypeResponse>;
  acceptOnboardingTerms(
    request: AcceptOnboardingTermsRequest,
  ): Promise<AcceptOnboardingTermsResponse>;
  deleteOnboardingDraft(): Promise<object>;
  getWalletBalance(groupId?: string, init?: RequestInit): Promise<GetWalletBalanceResponse>;
  getWalletEarningsEstimate(
    groupId?: string,
    init?: RequestInit,
  ): Promise<GetWalletEarningsEstimateResponse>;
  listBeneficiaries(
    groupId?: string,
    init?: RequestInit,
    options?: ListBeneficiariesOptions,
  ): Promise<ListBeneficiariesResponse>;
  initializeKycEmbedding(
    request: InitializeKycEmbeddingRequest,
    groupId?: string,
  ): Promise<InitializeKycEmbeddingResponse>;
  initializeKycRfiEmbedding(
    request: InitializeKycRfiEmbeddingRequest,
    groupId?: string,
  ): Promise<InitializeKycRfiEmbeddingResponse>;
  initializeBeneficiaryEmbedding(
    request: InitializeBeneficiaryEmbeddingRequest,
    groupId?: string,
  ): Promise<InitializeBeneficiaryEmbeddingResponse>;
  saveBeneficiary(request: SaveBeneficiaryRequest, groupId?: string): Promise<WalletBeneficiary>;
  archiveBeneficiary(beneficiaryId: string, groupId?: string): Promise<object>;
  initiateWithdrawal(
    request: InitiateWithdrawalRequest,
    groupId?: string,
  ): Promise<InitiateWithdrawalResponse>;
}

/**
 * The wire format models group ids as int64-ish numbers while the frontend
 * carries them as strings. A supplied malformed value must fail closed rather
 * than accidentally target a different group or fall back to the self wallet.
 */
function parseGroupId(groupId?: string): number | undefined {
  if (groupId === undefined) {
    return undefined;
  }
  if (!/^[1-9]\d*$/.test(groupId)) {
    throw new TypeError('Creator Wallet group id must be a positive integer');
  }
  const parsed = Number(groupId);
  if (!Number.isSafeInteger(parsed)) {
    throw new TypeError('Creator Wallet group id must be a safe integer');
  }
  return parsed;
}

/**
 * Both fields are handed straight to the Airwallex SDK but are optional in
 * the generated response, because the service spec marks nothing required.
 * A malformed response should fail with this message rather than surface
 * later as an opaque SDK error.
 */
function narrowBeneficiaryEmbeddingResponse(
  response: GeneratedInitializeBeneficiaryEmbeddingResponse,
): InitializeBeneficiaryEmbeddingResponse {
  const { clientId, authCode } = response;
  if (typeof clientId !== 'string' || typeof authCode !== 'string') {
    throw new TypeError('InitializeBeneficiaryEmbedding returned an unexpected payload');
  }
  return { clientId, authCode };
}

/**
 * Same narrowing rationale: callers key query-cache entries and list rows
 * off `beneficiaryId`, so an absent one has to fail loudly instead of
 * producing an unusable row.
 */
function narrowSavedBeneficiary(response: SaveBeneficiaryResponse): WalletBeneficiary {
  const { beneficiary } = response;
  if (!beneficiary || typeof beneficiary.beneficiaryId !== 'string') {
    throw new TypeError('SaveBeneficiary returned an unexpected payload');
  }
  return beneficiary;
}

export function createCreatorWalletsClient(
  options: CreatorWalletsClientOptions,
): CreatorWalletsClient {
  const { kycEmbeddingFallback, ...configurationParameters } = options;
  const api = new CreatorWalletsAPIApi(
    new Configuration({ credentials: 'include', ...configurationParameters }),
  );

  return {
    getOnboardingState(groupId, init) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfOnboardingStateGet({}, init)
          : api.v1GroupCreatorWalletIdGroupIdOnboardingStateGet({ creatorWalletIdGroupId }, init),
      );
    },

    getOnboardingRequirements(init) {
      return wrapError(api.v1SelfOnboardingRequirementsGet({}, init));
    },

    selectOnboardingAccountType(request) {
      return wrapError(
        api.v1SelfOnboardingAccountTypeselectPost({ selectOnboardingAccountTypeRequest: request }),
      );
    },

    acceptOnboardingTerms(request) {
      return wrapError(
        api.v1SelfOnboardingTermsacceptPost({ acceptOnboardingTermsRequest: request }),
      );
    },

    deleteOnboardingDraft() {
      return wrapError(api.v1SelfOnboardingDraftDelete({}));
    },

    getWalletBalance(groupId, init) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBalanceGet({}, init)
          : api.v1GroupCreatorWalletIdGroupIdWalletBalanceGet({ creatorWalletIdGroupId }, init),
      );
    },

    getWalletEarningsEstimate(groupId, init) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletEarningsEstimateGet({}, init)
          : api.v1GroupCreatorWalletIdGroupIdWalletEarningsEstimateGet(
              { creatorWalletIdGroupId },
              init,
            ),
      );
    },

    listBeneficiaries(groupId, init, listOptions) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      const includeArchived = listOptions?.includeArchived ? { includeArchived: true } : {};
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBeneficiariesGet(includeArchived, init)
          : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiariesGet(
              { creatorWalletIdGroupId, ...includeArchived },
              init,
            ),
      );
    },

    async initializeKycEmbedding(request, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      try {
        return await wrapError(
          creatorWalletIdGroupId === undefined
            ? api.v1SelfOnboardingKycEmbeddinginitializePost({
                initializeKycEmbeddingRequest: request,
              })
            : api.v1GroupCreatorWalletIdGroupIdOnboardingKycEmbeddinginitializePost({
                creatorWalletIdGroupId,
                initializeKycEmbeddingRequest: request,
              }),
        );
      } catch (err) {
        if (!kycEmbeddingFallback || !request.codeChallenge) {
          throw err;
        }
        return kycEmbeddingFallback(request.codeChallenge);
      }
    },

    initializeKycRfiEmbedding(request, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfOnboardingKycRfiEmbeddinginitializePost({
              initializeKycRfiEmbeddingRequest: request,
            })
          : api.v1GroupCreatorWalletIdGroupIdOnboardingKycRfiEmbeddinginitializePost({
              creatorWalletIdGroupId,
              initializeKycRfiEmbeddingRequest: request,
            }),
      );
    },

    async initializeBeneficiaryEmbedding(request, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      const response = await wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBeneficiaryEmbeddinginitializePost({
              initializeBeneficiaryEmbeddingRequest: request,
            })
          : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiaryEmbeddinginitializePost({
              creatorWalletIdGroupId,
              initializeBeneficiaryEmbeddingRequest: request,
            }),
      );
      return narrowBeneficiaryEmbeddingResponse(response);
    },

    async saveBeneficiary(request, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      const response = await wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBeneficiariesPost({ saveBeneficiaryRequest: request })
          : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiariesPost({
              creatorWalletIdGroupId,
              saveBeneficiaryRequest: request,
            }),
      );
      return narrowSavedBeneficiary(response);
    },

    archiveBeneficiary(beneficiaryId, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBeneficiariesBeneficiaryIdDelete({ beneficiaryId })
          : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiariesBeneficiaryIdDelete({
              creatorWalletIdGroupId,
              beneficiaryId,
            }),
      );
    },

    initiateWithdrawal(request, groupId) {
      const groupIdNum = parseGroupId(groupId);
      return wrapError(
        api.v1WalletWithdrawalsPost({
          initiateWithdrawalRequest: {
            ...request,
            creatorWalletId:
              groupIdNum === undefined ? request.creatorWalletId : { groupId: groupIdNum },
          },
        }),
      );
    },
  };
}
