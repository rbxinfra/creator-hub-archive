import {
  CreatorWalletsAPIApi,
  type InitializeBeneficiaryEmbeddingResponse as GeneratedInitializeBeneficiaryEmbeddingResponse,
  type ListRfisResponse,
  type SaveBeneficiaryResponse,
  type V1SelfWalletRfisGetRequest,
} from '@rbx/client-creator-wallets-api/v1';
import {
  wrapError,
  type AcceptOnboardingTermsResponse,
  type AcknowledgeOnboardingStatusResponse,
  type CreatorWalletsClient,
  type GetBeneficiaryWithdrawalLimitResponse,
  type GetOnboardingRequirementsResponse,
  type GetOnboardingStateResponse,
  type GetSanctionsScreeningResponse,
  type GetTaxRestrictionStateResponse,
  type GetWalletBalanceResponse,
  type GetWalletEarningsEstimateResponse,
  type GetWalletUpcomingPayoutsResponse,
  type GetWithdrawalResponse,
  type InitializeBeneficiaryEmbeddingRequest,
  type InitializeBeneficiaryEmbeddingResponse,
  type InitializeKycEmbeddingRequest,
  type InitializeKycEmbeddingResponse,
  type InitializeKycRfiEmbeddingRequest,
  type InitializeKycRfiEmbeddingResponse,
  type InitiateWithdrawalRequest,
  type InitiateWithdrawalResponse,
  type ListBeneficiariesResponse,
  narrowSanctionsScreeningSession,
  type OptOutTaxRestrictionCaseResponse,
  type SanctionsScreeningSession,
  type SaveBeneficiaryRequest,
  type SelectOnboardingAccountTypeResponse,
  type StartSanctionsScreeningResponse,
  type WalletBeneficiary,
} from '@rbx/creator-wallets/core';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type {
  AcceptOnboardingTermsRequest,
  AcceptOnboardingTermsResponse,
  CreatorWalletBalance,
  CreatorWalletId,
  CreatorWalletOnboardingState,
  Eligible,
  EmailVerificationStatus,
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
  MoneyAttos,
  OnboardingDraft,
  OnboardingEligibility,
  OnboardingRequestedForInformation,
  OnboardingRequirements,
  SaveBeneficiaryRequest,
  SelectOnboardingAccountTypeRequest,
  SelectOnboardingAccountTypeResponse,
  WalletBeneficiary,
  WalletTarget,
} from '@rbx/creator-wallets/core';
export { Currency } from '@rbx/creator-wallets/core';
export { RfiStatus, RfiType } from '@rbx/client-creator-wallets-api/v1';
export type { ListRfisResponse, WalletRfi } from '@rbx/client-creator-wallets-api/v1';

/** The filter and paging of `ListRfis`; the wallet is the signed-in creator's own. */
export type ListRfisRequest = Pick<V1SelfWalletRfisGetRequest, 'status' | 'pageSize' | 'cursor'>;

/** The shared client plus the endpoints only creator-hub calls. */
export interface CreatorWalletsAppClient extends CreatorWalletsClient {
  /** Lists the requests for information on the signed-in creator's own wallet. */
  listRfis(request?: ListRfisRequest, init?: RequestInit): Promise<ListRfisResponse>;
}

export function createCreatorWalletsApi(): CreatorWalletsAPIApi {
  return new CreatorWalletsAPIApi(createClientConfiguration('creator-wallets', 'bedev2'));
}

const api = createCreatorWalletsApi();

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

function narrowBeneficiaryEmbeddingResponse(
  response: GeneratedInitializeBeneficiaryEmbeddingResponse,
): InitializeBeneficiaryEmbeddingResponse {
  const { clientId, authCode, loginAs } = response;
  if (typeof clientId !== 'string' || typeof authCode !== 'string') {
    throw new TypeError('InitializeBeneficiaryEmbedding returned an unexpected payload');
  }
  return { clientId, authCode, loginAs };
}

function narrowSavedBeneficiary(response: SaveBeneficiaryResponse): WalletBeneficiary {
  const { beneficiary } = response;
  if (!beneficiary || typeof beneficiary.beneficiaryId !== 'string') {
    throw new TypeError('SaveBeneficiary returned an unexpected payload');
  }
  return beneficiary;
}

const creatorWalletsClient: CreatorWalletsAppClient = {
  getOnboardingState(groupId, init): Promise<GetOnboardingStateResponse> {
    const creatorWalletIdGroupId = parseGroupId(groupId);
    return wrapError(
      creatorWalletIdGroupId === undefined
        ? api.v1SelfOnboardingStateGet({}, init)
        : api.v1GroupCreatorWalletIdGroupIdOnboardingStateGet({ creatorWalletIdGroupId }, init),
    );
  },

  getOnboardingRequirements(init): Promise<GetOnboardingRequirementsResponse> {
    return wrapError(api.v1SelfOnboardingRequirementsGet({}, init));
  },

  selectOnboardingAccountType(request): Promise<SelectOnboardingAccountTypeResponse> {
    return wrapError(
      api.v1SelfOnboardingAccountTypeselectPost({ selectOnboardingAccountTypeRequest: request }),
    );
  },

  acceptOnboardingTerms(request): Promise<AcceptOnboardingTermsResponse> {
    return wrapError(
      api.v1SelfOnboardingTermsacceptPost({ acceptOnboardingTermsRequest: request }),
    );
  },

  deleteOnboardingDraft(): Promise<object> {
    return wrapError(api.v1SelfOnboardingDraftDelete({}));
  },

  acknowledgeOnboardingStatus(request, groupId): Promise<AcknowledgeOnboardingStatusResponse> {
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

  getSanctionsScreening(init): Promise<GetSanctionsScreeningResponse> {
    return wrapError(api.v1SelfOnboardingSanctionsScreeningGet({}, init));
  },

  startSanctionsScreening(): Promise<StartSanctionsScreeningResponse> {
    return wrapError(
      api.v1SelfOnboardingSanctionsScreeningstartPost({ startSanctionsScreeningRequest: {} }),
    );
  },

  async initializeSanctionsScreeningEmbedding(): Promise<SanctionsScreeningSession> {
    const response = await wrapError(
      api.v1SelfOnboardingSanctionsScreeningEmbeddinginitializePost({
        initializeSanctionsScreeningEmbeddingRequest: {},
      }),
    );
    return narrowSanctionsScreeningSession(response);
  },

  getTaxRestrictionState(init): Promise<GetTaxRestrictionStateResponse> {
    return wrapError(api.v1SelfTaxRestrictionGet(init));
  },

  optOutTaxRestrictionCase(request): Promise<OptOutTaxRestrictionCaseResponse> {
    return wrapError(
      api.v1SelfTaxRestrictionCaseoptOutPost({ optOutTaxRestrictionCaseRequest: request }),
    );
  },

  getWalletBalance(groupId, init): Promise<GetWalletBalanceResponse> {
    const creatorWalletIdGroupId = parseGroupId(groupId);
    return wrapError(
      creatorWalletIdGroupId === undefined
        ? api.v1SelfWalletBalanceGet({}, init)
        : api.v1GroupCreatorWalletIdGroupIdWalletBalanceGet({ creatorWalletIdGroupId }, init),
    );
  },

  getWalletEarningsEstimate(groupId, init): Promise<GetWalletEarningsEstimateResponse> {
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

  getWalletUpcomingPayouts(init): Promise<GetWalletUpcomingPayoutsResponse> {
    return wrapError(api.getWalletUpcomingPayouts(init));
  },

  listBeneficiaries(groupId, init, options): Promise<ListBeneficiariesResponse> {
    const creatorWalletIdGroupId = parseGroupId(groupId);
    const includeArchived = options?.includeArchived ? { includeArchived: true } : {};
    return wrapError(
      creatorWalletIdGroupId === undefined
        ? api.v1SelfWalletBeneficiariesGet(includeArchived, init)
        : api.v1GroupCreatorWalletIdGroupIdWalletBeneficiariesGet(
            { creatorWalletIdGroupId, ...includeArchived },
            init,
          ),
    );
  },

  initializeKycEmbedding(
    request: InitializeKycEmbeddingRequest,
    groupId,
  ): Promise<InitializeKycEmbeddingResponse> {
    const creatorWalletIdGroupId = parseGroupId(groupId);
    return wrapError(
      creatorWalletIdGroupId === undefined
        ? api.v1SelfOnboardingKycEmbeddinginitializePost({
            initializeKycEmbeddingRequest: request,
          })
        : api.v1GroupCreatorWalletIdGroupIdOnboardingKycEmbeddinginitializePost({
            creatorWalletIdGroupId,
            initializeKycEmbeddingRequest: request,
          }),
    );
  },

  initializeKycRfiEmbedding(
    request: InitializeKycRfiEmbeddingRequest,
    groupId,
  ): Promise<InitializeKycRfiEmbeddingResponse> {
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

  listRfis(request = {}, init): Promise<ListRfisResponse> {
    return wrapError(api.v1SelfWalletRfisGet(request, init));
  },

  async initializeBeneficiaryEmbedding(
    request: InitializeBeneficiaryEmbeddingRequest,
    groupId,
  ): Promise<InitializeBeneficiaryEmbeddingResponse> {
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

  async saveBeneficiary(request: SaveBeneficiaryRequest, groupId): Promise<WalletBeneficiary> {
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

  archiveBeneficiary(beneficiaryId, groupId): Promise<object> {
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

  getBeneficiaryWithdrawalLimit(
    beneficiaryId,
    groupId,
    init,
  ): Promise<GetBeneficiaryWithdrawalLimitResponse> {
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

  initiateWithdrawal(
    request: InitiateWithdrawalRequest,
    groupId,
  ): Promise<InitiateWithdrawalResponse> {
    const groupIdNumber = parseGroupId(groupId);
    return wrapError(
      api.v1WalletWithdrawalsPost({
        initiateWithdrawalRequest: {
          ...request,
          creatorWalletId:
            groupIdNumber === undefined
              ? request.creatorWalletId
              : { ...request.creatorWalletId, groupId: groupIdNumber },
        },
      }),
    );
  },

  getWithdrawal(moneyMovementIntentId, groupId, init): Promise<GetWithdrawalResponse> {
    const creatorWalletIdGroupId = parseGroupId(groupId);
    return wrapError(
      api.v1WalletWithdrawalsMoneyMovementIntentIdGet(
        { moneyMovementIntentId, creatorWalletIdGroupId },
        init,
      ),
    );
  },
};

export default creatorWalletsClient;
