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
  type InitializeSanctionsScreeningEmbeddingResponse,
  type SaveBeneficiaryResponse,
} from '@rbx/client-creator-wallets-api/v1';
import { Configuration, type ConfigurationParameters } from '@rbx/clients-core';
import { wrapError } from './errors';
import type {
  AcceptOnboardingTermsRequest,
  AcceptOnboardingTermsResponse,
  AcknowledgeOnboardingStatusRequest,
  AcknowledgeOnboardingStatusResponse,
  GetBeneficiaryWithdrawalLimitResponse,
  GetOnboardingRequirementsResponse,
  GetOnboardingStateResponse,
  GetSanctionsScreeningResponse,
  GetTaxRestrictionStateResponse,
  GetWalletBalanceResponse,
  GetWalletEarningsEstimateResponse,
  GetWalletUpcomingPayoutsResponse,
  GetWithdrawalResponse,
  InitializeBeneficiaryEmbeddingRequest,
  InitializeBeneficiaryEmbeddingResponse,
  InitializeKycEmbeddingRequest,
  InitializeKycEmbeddingResponse,
  InitializeKycRfiEmbeddingRequest,
  InitializeKycRfiEmbeddingResponse,
  InitiateWithdrawalRequest,
  InitiateWithdrawalResponse,
  ListBeneficiariesResponse,
  OptOutTaxRestrictionCaseRequest,
  OptOutTaxRestrictionCaseResponse,
  SanctionsScreeningSession,
  SaveBeneficiaryRequest,
  SelectOnboardingAccountTypeRequest,
  SelectOnboardingAccountTypeResponse,
  StartSanctionsScreeningResponse,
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
  /** `request.status` must be the wallet's current announced outcome, or the server rejects it. */
  acknowledgeOnboardingStatus(
    request: AcknowledgeOnboardingStatusRequest,
    groupId?: string,
  ): Promise<AcknowledgeOnboardingStatusResponse>;
  /** Sanctions screening exists only for the signed-in user's own wallet. Responses must not be cached. */
  getSanctionsScreening(init?: RequestInit): Promise<GetSanctionsScreeningResponse>;
  /** Starts screening only when the user has no decision and no screening in progress. */
  startSanctionsScreening(): Promise<StartSanctionsScreeningResponse>;
  initializeSanctionsScreeningEmbedding(): Promise<SanctionsScreeningSession>;
  /** Tax restrictions exist only for the signed-in user's own wallet. Responses must not be cached. */
  getTaxRestrictionState(init?: RequestInit): Promise<GetTaxRestrictionStateResponse>;
  /** Only an open payment pause can be opted out of; retries must resend the identical request. */
  optOutTaxRestrictionCase(
    request: OptOutTaxRestrictionCaseRequest,
  ): Promise<OptOutTaxRestrictionCaseResponse>;
  getWalletBalance(groupId?: string, init?: RequestInit): Promise<GetWalletBalanceResponse>;
  getWalletEarningsEstimate(
    groupId?: string,
    init?: RequestInit,
  ): Promise<GetWalletEarningsEstimateResponse>;
  /** Upcoming post-tax USD payouts exist only for the signed-in user's own wallet. */
  getWalletUpcomingPayouts(init?: RequestInit): Promise<GetWalletUpcomingPayoutsResponse>;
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
  /** No `withdrawalLimit` means no limit applies. Responses must not be cached. */
  getBeneficiaryWithdrawalLimit(
    beneficiaryId: string,
    groupId?: string,
    init?: RequestInit,
  ): Promise<GetBeneficiaryWithdrawalLimitResponse>;
  initiateWithdrawal(
    request: InitiateWithdrawalRequest,
    groupId?: string,
  ): Promise<InitiateWithdrawalResponse>;
  /**
   * Whether the payout provider has accepted or rejected a withdrawal from `initiateWithdrawal`.
   * Rejects with 404 for a withdrawal outside the wallet. Responses must not be cached.
   */
  getWithdrawal(
    moneyMovementIntentId: string,
    groupId?: string,
    init?: RequestInit,
  ): Promise<GetWithdrawalResponse>;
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
  const { clientId, authCode, loginAs } = response;
  if (typeof clientId !== 'string' || typeof authCode !== 'string') {
    throw new TypeError('InitializeBeneficiaryEmbedding returned an unexpected payload');
  }
  return { clientId, authCode, loginAs };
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

/**
 * The inquiry ID and session token are handed straight to the Persona SDK, so
 * a malformed response fails here rather than as an opaque SDK error.
 */
export function narrowSanctionsScreeningSession(
  response: InitializeSanctionsScreeningEmbeddingResponse,
): SanctionsScreeningSession {
  const { inquiryId, sessionToken } = response;
  if (!inquiryId || !sessionToken) {
    throw new TypeError('InitializeSanctionsScreeningEmbedding returned an unexpected payload');
  }
  return { inquiryId, sessionToken };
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

    acknowledgeOnboardingStatus(request, groupId) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfOnboardingStatusacknowledgePost({
              acknowledgeOnboardingStatusRequest: request,
            })
          : api.v1GroupCreatorWalletIdGroupIdOnboardingStatusacknowledgePost({
              creatorWalletIdGroupId,
              acknowledgeOnboardingStatusRequest: request,
            }),
      );
    },

    getSanctionsScreening(init) {
      return wrapError(api.v1SelfOnboardingSanctionsScreeningGet({}, init));
    },

    startSanctionsScreening() {
      return wrapError(
        api.v1SelfOnboardingSanctionsScreeningstartPost({ startSanctionsScreeningRequest: {} }),
      );
    },

    async initializeSanctionsScreeningEmbedding() {
      const response = await wrapError(
        api.v1SelfOnboardingSanctionsScreeningEmbeddinginitializePost({
          initializeSanctionsScreeningEmbeddingRequest: {},
        }),
      );
      return narrowSanctionsScreeningSession(response);
    },

    getTaxRestrictionState(init) {
      return wrapError(api.v1SelfTaxRestrictionGet(init));
    },

    optOutTaxRestrictionCase(request) {
      return wrapError(
        api.v1SelfTaxRestrictionCaseoptOutPost({ optOutTaxRestrictionCaseRequest: request }),
      );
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

    getWalletUpcomingPayouts(init) {
      return wrapError(api.getWalletUpcomingPayouts(init));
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

    getBeneficiaryWithdrawalLimit(beneficiaryId, groupId, init) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        creatorWalletIdGroupId === undefined
          ? api.v1SelfWalletBeneficiariesBeneficiaryIdWithdrawalLimitGet({ beneficiaryId }, init)
          : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiariesBeneficiaryIdWithdrawalLimitGet(
              { creatorWalletIdGroupId, beneficiaryId },
              init,
            ),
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

    getWithdrawal(moneyMovementIntentId, groupId, init) {
      const creatorWalletIdGroupId = parseGroupId(groupId);
      return wrapError(
        api.v1WalletWithdrawalsMoneyMovementIntentIdGet(
          { moneyMovementIntentId, creatorWalletIdGroupId },
          init,
        ),
      );
    },
  };
}
