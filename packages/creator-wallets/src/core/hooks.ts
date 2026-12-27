import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationOptions, UseQueryOptions } from '@tanstack/react-query';
import { useCreatorWalletsClient } from './CreatorWalletsProvider';
import type { CreatorWalletsApiError } from './errors';
import { withInvalidation } from './queryCompat';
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
  WalletTarget,
} from './types';

// =============================================================================
// Query Keys
// =============================================================================

export const creatorWalletsKeys = {
  all: ['creatorWallets'] as const,
  onboardingState: (groupId?: string) =>
    ['creatorWallets', 'onboardingState', groupId ?? 'self'] as const,
  onboardingRequirements: () => ['creatorWallets', 'onboardingRequirements', 'self'] as const,
  sanctionsScreening: () => ['creatorWallets', 'sanctionsScreening', 'self'] as const,
  taxRestrictionState: () => ['creatorWallets', 'taxRestrictionState', 'self'] as const,
  walletBalance: (groupId?: string) =>
    ['creatorWallets', 'walletBalance', groupId ?? 'self'] as const,
  walletEarningsEstimate: (groupId?: string) =>
    ['creatorWallets', 'walletEarningsEstimate', groupId ?? 'self'] as const,
  walletUpcomingPayouts: () => ['creatorWallets', 'walletUpcomingPayouts', 'self'] as const,
  robuxBalance: (scopeType?: 'user' | 'group', scopeId?: number) =>
    ['creatorWallets', 'robuxBalance', scopeType, scopeId] as const,
  // Archived listings extend the base key, so invalidating `beneficiaries(groupId)` clears both.
  beneficiaries: (groupId?: string, includeArchived = false) =>
    includeArchived
      ? (['creatorWallets', 'beneficiaries', groupId ?? 'self', 'includeArchived'] as const)
      : (['creatorWallets', 'beneficiaries', groupId ?? 'self'] as const),
  // Per-beneficiary keys extend this, so invalidating it clears every beneficiary's limit.
  beneficiaryWithdrawalLimits: (groupId?: string) =>
    ['creatorWallets', 'beneficiaryWithdrawalLimit', groupId ?? 'self'] as const,
  beneficiaryWithdrawalLimit: (beneficiaryId: string, groupId?: string) =>
    ['creatorWallets', 'beneficiaryWithdrawalLimit', groupId ?? 'self', beneficiaryId] as const,
  withdrawal: (moneyMovementIntentId: string, groupId?: string) =>
    ['creatorWallets', 'withdrawal', groupId ?? 'self', moneyMovementIntentId] as const,
};

// =============================================================================
// Query Hooks
// =============================================================================

type OnboardingStateQueryOptions = Omit<
  UseQueryOptions<GetOnboardingStateResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type WalletBalanceQueryOptions = Omit<
  UseQueryOptions<GetWalletBalanceResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type BeneficiariesQueryOptions = Omit<
  UseQueryOptions<ListBeneficiariesResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type BeneficiaryWithdrawalLimitQueryOptions = Omit<
  UseQueryOptions<GetBeneficiaryWithdrawalLimitResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type OnboardingRequirementsQueryOptions = Omit<
  UseQueryOptions<GetOnboardingRequirementsResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type SanctionsScreeningQueryOptions = Omit<
  UseQueryOptions<GetSanctionsScreeningResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

type TaxRestrictionStateQueryOptions = Omit<
  UseQueryOptions<GetTaxRestrictionStateResponse, CreatorWalletsApiError>,
  'queryKey' | 'queryFn'
>;

/**
 * Single source of truth for both the onboarding state oneof and the
 * eligibility verdict. The response carries `onboardingState` (the proto
 * state oneof) and `eligibility` (canStartKyc, ageGroup,
 * emailVerificationStatus) together, so every consumer reads from this one
 * query to share a cache entry and a single round-trip per refetch.
 */
export function useOnboardingState(target?: WalletTarget, options?: OnboardingStateQueryOptions) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useQuery<GetOnboardingStateResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.onboardingState(groupId),
    queryFn: async ({ signal }) => {
      const state = await client.getOnboardingState(groupId, { signal });
      // A live personal response can omit the default false. A restored snapshot has no verdict.
      return groupId === undefined
        ? { ...state, showInvalidTaxInfo: state.showInvalidTaxInfo ?? false }
        : state;
    },
    ...options,
  });
}

/**
 * Birth date and email checks for the signed-in user's onboarding. The server
 * re-evaluates the same checks before KYC, so this only drives the UI.
 */
export function useOnboardingRequirements(options?: OnboardingRequirementsQueryOptions) {
  const client = useCreatorWalletsClient();

  return useQuery<GetOnboardingRequirementsResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.onboardingRequirements(),
    queryFn: ({ signal }) => client.getOnboardingRequirements({ signal }),
    ...options,
  });
}

/**
 * The signed-in user's sanctions screening. Financial Platform can change it at
 * any time, so it is refetched on every mount.
 */
export function useSanctionsScreening(options?: SanctionsScreeningQueryOptions) {
  const client = useCreatorWalletsClient();

  return useQuery<GetSanctionsScreeningResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.sanctionsScreening(),
    queryFn: ({ signal }) => client.getSanctionsScreening({ signal }),
    ...options,
  });
}

/**
 * The signed-in user's tax payment pause or block. Tax-service can open or close one at any
 * time, so it is refetched on every mount.
 */
export function useTaxRestrictionState(options?: TaxRestrictionStateQueryOptions) {
  const client = useCreatorWalletsClient();

  return useQuery<GetTaxRestrictionStateResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.taxRestrictionState(),
    queryFn: ({ signal }) => client.getTaxRestrictionState({ signal }),
    ...options,
  });
}

export function useWalletBalance(target?: WalletTarget, options?: WalletBalanceQueryOptions) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useQuery<GetWalletBalanceResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.walletBalance(groupId),
    queryFn: ({ signal }) => client.getWalletBalance(groupId, { signal }),
    ...options,
  });
}

export function useBeneficiaries(target?: WalletTarget, options?: BeneficiariesQueryOptions) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useQuery<ListBeneficiariesResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.beneficiaries(groupId),
    queryFn: ({ signal }) => client.listBeneficiaries(groupId, { signal }),
    ...options,
  });
}

/** Idle until a beneficiary is chosen. */
export function useBeneficiaryWithdrawalLimit(
  beneficiaryId: string | undefined,
  target?: WalletTarget,
  options?: BeneficiaryWithdrawalLimitQueryOptions,
) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  // `skipToken` would be clearer, but it does not exist in v4, which this package also supports.
  const id = beneficiaryId ?? '';
  return useQuery<GetBeneficiaryWithdrawalLimitResponse, CreatorWalletsApiError>({
    queryKey: creatorWalletsKeys.beneficiaryWithdrawalLimit(id, groupId),
    queryFn: ({ signal }) => client.getBeneficiaryWithdrawalLimit(id, groupId, { signal }),
    ...options,
    enabled: id !== '' && (options?.enabled ?? true),
  });
}

// =============================================================================
// Mutation Hooks
// =============================================================================

type KycEmbeddingMutationOptions = Omit<
  UseMutationOptions<
    InitializeKycEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeKycEmbeddingRequest
  >,
  'mutationFn'
>;

type KycRfiEmbeddingMutationOptions = Omit<
  UseMutationOptions<
    InitializeKycRfiEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeKycRfiEmbeddingRequest
  >,
  'mutationFn'
>;

type BeneficiaryEmbeddingMutationOptions = Omit<
  UseMutationOptions<
    InitializeBeneficiaryEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeBeneficiaryEmbeddingRequest
  >,
  'mutationFn'
>;

type SaveBeneficiaryMutationOptions = Omit<
  UseMutationOptions<WalletBeneficiary, CreatorWalletsApiError, SaveBeneficiaryRequest>,
  'mutationFn'
>;

type InitiateWithdrawalMutationOptions = Omit<
  UseMutationOptions<InitiateWithdrawalResponse, CreatorWalletsApiError, InitiateWithdrawalRequest>,
  'mutationFn'
>;

type ArchiveBeneficiaryMutationOptions = Omit<
  UseMutationOptions<object, CreatorWalletsApiError, string>,
  'mutationFn'
>;

type SelectOnboardingAccountTypeMutationOptions = Omit<
  UseMutationOptions<
    SelectOnboardingAccountTypeResponse,
    CreatorWalletsApiError,
    SelectOnboardingAccountTypeRequest
  >,
  'mutationFn'
>;

type AcceptOnboardingTermsMutationOptions = Omit<
  UseMutationOptions<
    AcceptOnboardingTermsResponse,
    CreatorWalletsApiError,
    AcceptOnboardingTermsRequest
  >,
  'mutationFn'
>;

type DeleteOnboardingDraftMutationOptions = Omit<
  UseMutationOptions<object, CreatorWalletsApiError>,
  'mutationFn'
>;

type AcknowledgeOnboardingStatusMutationOptions = Omit<
  UseMutationOptions<
    AcknowledgeOnboardingStatusResponse,
    CreatorWalletsApiError,
    AcknowledgeOnboardingStatusRequest
  >,
  'mutationFn'
>;

type StartSanctionsScreeningMutationOptions = Omit<
  UseMutationOptions<StartSanctionsScreeningResponse, CreatorWalletsApiError>,
  'mutationFn'
>;

type SanctionsScreeningEmbeddingMutationOptions = Omit<
  UseMutationOptions<SanctionsScreeningSession, CreatorWalletsApiError>,
  'mutationFn'
>;

type OptOutTaxRestrictionCaseMutationOptions = Omit<
  UseMutationOptions<
    OptOutTaxRestrictionCaseResponse,
    CreatorWalletsApiError,
    OptOutTaxRestrictionCaseRequest
  >,
  'mutationFn'
>;

/** Creates the onboarding draft, or updates its account type when one exists. */
export function useSelectOnboardingAccountType(
  options?: SelectOnboardingAccountTypeMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();

  return useMutation<
    SelectOnboardingAccountTypeResponse,
    CreatorWalletsApiError,
    SelectOnboardingAccountTypeRequest
  >({
    ...options,
    mutationFn: (request) => client.selectOnboardingAccountType(request),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.onboardingState() }),
      options?.onSuccess,
    ),
  });
}

export function useAcceptOnboardingTerms(options?: AcceptOnboardingTermsMutationOptions) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();

  return useMutation<
    AcceptOnboardingTermsResponse,
    CreatorWalletsApiError,
    AcceptOnboardingTermsRequest
  >({
    ...options,
    mutationFn: (request) => client.acceptOnboardingTerms(request),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.onboardingState() }),
      options?.onSuccess,
    ),
  });
}

/** Discards the onboarding draft. The server allows this only before KYC is submitted. */
export function useDeleteOnboardingDraft(options?: DeleteOnboardingDraftMutationOptions) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();

  return useMutation<object, CreatorWalletsApiError>({
    ...options,
    mutationFn: () => client.deleteOnboardingDraft(),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.onboardingState() }),
      options?.onSuccess,
    ),
  });
}

/** Records that the creator has seen the status screen for the wallet's current announced outcome. */
export function useAcknowledgeOnboardingStatus(
  target?: WalletTarget,
  options?: AcknowledgeOnboardingStatusMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();
  const groupId = target?.groupId;

  return useMutation<
    AcknowledgeOnboardingStatusResponse,
    CreatorWalletsApiError,
    AcknowledgeOnboardingStatusRequest
  >({
    ...options,
    mutationFn: (request) => client.acknowledgeOnboardingStatus(request, groupId),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.all }),
      options?.onSuccess,
    ),
  });
}

/** Starts screening, or returns the current status when a screening already exists. */
export function useStartSanctionsScreening(options?: StartSanctionsScreeningMutationOptions) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();

  return useMutation<StartSanctionsScreeningResponse, CreatorWalletsApiError>({
    ...options,
    mutationFn: () => client.startSanctionsScreening(),
    onSuccess: withInvalidation(
      () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.sanctionsScreening() }),
          queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.onboardingRequirements() }),
        ]),
      options?.onSuccess,
    ),
  });
}

/** Opts the creator out of their open tax payment pause. Payouts and estimates change with it. */
export function useOptOutTaxRestrictionCase(options?: OptOutTaxRestrictionCaseMutationOptions) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();

  return useMutation<
    OptOutTaxRestrictionCaseResponse,
    CreatorWalletsApiError,
    OptOutTaxRestrictionCaseRequest
  >({
    ...options,
    mutationFn: async (request) => {
      const response = await client.optOutTaxRestrictionCase(request);
      // Keeps the card off the closed pause even if the refetch below fails.
      queryClient.setQueryData(creatorWalletsKeys.taxRestrictionState(), response);
      return response;
    },
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.all }),
      options?.onSuccess,
    ),
    // A failed opt-out may mean the case changed, so re-read it before the caller decides what to do.
    onError: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.taxRestrictionState() }),
      options?.onError,
    ),
  });
}

/** Fetches a short-lived Persona session for the user's current screening. Never cached. */
export function useInitializeSanctionsScreeningEmbedding(
  options?: SanctionsScreeningEmbeddingMutationOptions,
) {
  const client = useCreatorWalletsClient();

  return useMutation<SanctionsScreeningSession, CreatorWalletsApiError>({
    mutationFn: () => client.initializeSanctionsScreeningEmbedding(),
    ...options,
  });
}

export function useInitializeKycEmbedding(
  target?: WalletTarget,
  options?: KycEmbeddingMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useMutation<
    InitializeKycEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeKycEmbeddingRequest
  >({
    mutationFn: (request) => client.initializeKycEmbedding(request, groupId),
    ...options,
  });
}

export function useInitializeKycRfiEmbedding(
  target?: WalletTarget,
  options?: KycRfiEmbeddingMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useMutation<
    InitializeKycRfiEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeKycRfiEmbeddingRequest
  >({
    mutationFn: (request) => client.initializeKycRfiEmbedding(request, groupId),
    ...options,
  });
}

export function useInitializeBeneficiaryEmbedding(
  target?: WalletTarget,
  options?: BeneficiaryEmbeddingMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;

  return useMutation<
    InitializeBeneficiaryEmbeddingResponse,
    CreatorWalletsApiError,
    InitializeBeneficiaryEmbeddingRequest
  >({
    mutationFn: (request) => client.initializeBeneficiaryEmbedding(request, groupId),
    ...options,
  });
}

/**
 * Called once the embedded form yields a provider-minted `beneficiaryId`,
 * which the request is keyed on.
 */
export function useSaveBeneficiary(
  target?: WalletTarget,
  options?: SaveBeneficiaryMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();
  const groupId = target?.groupId;

  return useMutation<WalletBeneficiary, CreatorWalletsApiError, SaveBeneficiaryRequest>({
    ...options,
    mutationFn: (request) => client.saveBeneficiary(request, groupId),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.beneficiaries(groupId) }),
      options?.onSuccess,
    ),
  });
}

export function useArchiveBeneficiary(
  target?: WalletTarget,
  options?: ArchiveBeneficiaryMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();
  const groupId = target?.groupId;

  return useMutation<object, CreatorWalletsApiError, string>({
    ...options,
    mutationFn: (beneficiaryId) => client.archiveBeneficiary(beneficiaryId, groupId),
    onSuccess: withInvalidation(
      () => queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.beneficiaries(groupId) }),
      options?.onSuccess,
    ),
  });
}

export function useInitiateWithdrawal(
  target?: WalletTarget,
  options?: InitiateWithdrawalMutationOptions,
) {
  const client = useCreatorWalletsClient();
  const queryClient = useQueryClient();
  const groupId = target?.groupId;

  return useMutation<InitiateWithdrawalResponse, CreatorWalletsApiError, InitiateWithdrawalRequest>(
    {
      ...options,
      mutationFn: (request) => client.initiateWithdrawal(request, groupId),
      onSuccess: withInvalidation(
        () =>
          Promise.all([
            queryClient.invalidateQueries({ queryKey: creatorWalletsKeys.walletBalance(groupId) }),
            // Stale for the next read only: refetching here would hold up a withdrawal that succeeded.
            queryClient.invalidateQueries({
              queryKey: creatorWalletsKeys.beneficiaryWithdrawalLimits(groupId),
              refetchType: 'none',
            }),
          ]),
        options?.onSuccess,
      ),
    },
  );
}
