import { useCallback, useEffect, useRef, useState } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import { AccessManagementClient } from '@modules/clients/accessManagement';
import { TaxOnboardingStatus } from '@modules/clients/creatorTaxApi';
import type { TaxResubmissionMode } from '@modules/creator-wallets/consts/walletSetupNavigation';
import { creatorWalletsKeys } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import type { useTaxSubmissionStatus } from '@modules/devex/global/taxes/hooks/useTaxSubmissionStatus';
import { isTaxActionRequired } from '@modules/devex/global/taxes/utils/taxDocumentationStatus';

export const SECURITY_POLL_INTERVAL_MS = 5_000;
export const SECURITY_POLL_TIMEOUT_MS = 5 * 60_000;

/*
  AMP V2 `account_authentication/AccountAuthentication` feature. True when the
  signed-in user has email, authenticator, or security key 2-step verification
  enabled, or is enrolled in Enhanced Protection. Evaluates to Denied on error.
*/
const ACCOUNT_SECURITY_FEATURE_NAME = 'HasTwoStepVerificationEnabled';
const ACCOUNT_SECURITY_NAMESPACE = 'account_authentication/AccountAuthentication';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/*
Example response:
{
  "featureName": "HasTwoStepVerificationEnabled",
  "access": "Granted",
  "recourse": null,
  "shouldPrompt": false
}
*/
export const fetchIsAccountSecurityOn = async (signal?: AbortSignal): Promise<boolean> => {
  // The generated client types this response as void, so read the raw body.
  const response =
    await AccessManagementClient.accessManagementApi.accessManagementAPIGetUpsellFeatureAccessRaw(
      { featureName: ACCOUNT_SECURITY_FEATURE_NAME, namespace: ACCOUNT_SECURITY_NAMESPACE },
      { signal },
    );
  const json: unknown = await response.raw.json();
  if (!isRecord(json) || typeof json.access !== 'string') {
    throw new Error('"access" not found in response');
  }
  return json.access === 'Granted';
};

export const walletAccountSecurityQueryKey = (userId?: number) =>
  ['creatorWallets', 'accountSecurity', userId] as const;

export const isTaxInformationSubmitted = (status: string | undefined): boolean =>
  status === TaxOnboardingStatus.InReview || status === TaxOnboardingStatus.Complete;

export type WalletSetupStatus = {
  isSecurityOn: boolean;
  /** True once 2-step verification data is available, even if a later refetch failed. */
  hasSecurityStatus: boolean;
  isTaxSubmitted: boolean;
  isTaxComplete: boolean;
  isTaxActionRequired: boolean;
  taxSubmissionMode: TaxResubmissionMode | 'default';
  /** The tax form needs treaty information (`ADDITIONAL_INFO_REQUIRED`); a subset of `isTaxActionRequired`. */
  isTaxTreatyInfoRequired: boolean;
  completedCount: number;
  isLoading: boolean;
  isError: boolean;
  isSecurityPolling: boolean;
  retry: () => void;
  /** Refetches 2-step verification now and resolves whether security is on. */
  refetchSecurity: () => Promise<boolean>;
  startSecurityPolling: () => void;
  stopSecurityPolling: () => void;
};

/**
 * Tracks the self wallet's setup requirements: account security and tax
 * information. When either requirement changes, the onboarding state is refetched so the wallet
 * backend can move an `accountCreated` wallet to `verified` on read.
 */
export const useWalletSetupStatus = ({
  enabled,
  tax,
}: {
  enabled: boolean;
  tax: ReturnType<typeof useTaxSubmissionStatus>;
}): WalletSetupStatus => {
  const queryClient = useQueryClient();
  const { user } = useAuthentication();
  const [isPollRequested, setIsPollRequested] = useState(false);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const userId = user?.id;
  const securityQuery = useQuery({
    queryKey: walletAccountSecurityQueryKey(userId),
    queryFn:
      enabled && userId !== undefined
        ? ({ signal }) => fetchIsAccountSecurityOn(signal)
        : skipToken,
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) =>
      isPollRequested && query.state.data !== true ? SECURITY_POLL_INTERVAL_MS : false,
  });
  const { query: taxQuery, status: taxStatus } = tax;
  const serverTaxStatus = taxQuery.data?.onboardingStatus;
  const isSecurityOn = securityQuery.data === true;
  const isSecurityPolling = isPollRequested && !isSecurityOn;
  const isTaxSubmitted = isTaxInformationSubmitted(taxStatus);
  const isTaxComplete = serverTaxStatus === TaxOnboardingStatus.Complete;

  const stopSecurityPolling = useCallback(() => {
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
    setIsPollRequested(false);
  }, []);

  const startSecurityPolling = useCallback(() => {
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
    }
    setIsPollRequested(true);
    pollTimeoutRef.current = setTimeout(() => {
      pollTimeoutRef.current = null;
      setIsPollRequested(false);
    }, SECURITY_POLL_TIMEOUT_MS);
  }, []);

  useEffect(() => stopSecurityPolling, [stopSecurityPolling]);

  const previousRequirementsRef = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || securityQuery.isPending || taxQuery.isPending) {
      return;
    }
    const requirements = `${String(isSecurityOn)}:${serverTaxStatus ?? ''}`;
    if (
      previousRequirementsRef.current !== null &&
      previousRequirementsRef.current !== requirements
    ) {
      queryClient
        .invalidateQueries(
          { queryKey: creatorWalletsKeys.onboardingState() },
          { cancelRefetch: !tax.isPollingWallet },
        )
        .catch(() => undefined);
    }
    previousRequirementsRef.current = requirements;
  }, [
    enabled,
    isSecurityOn,
    queryClient,
    securityQuery.isPending,
    serverTaxStatus,
    taxQuery.isPending,
    tax.isPollingWallet,
  ]);

  const { refetch: refetchSecurityQuery } = securityQuery;
  const refetchSecurity = useCallback(async () => {
    const result = await refetchSecurityQuery();
    return result.data === true;
  }, [refetchSecurityQuery]);

  const { refetch: refetchTaxQuery } = taxQuery;
  const retry = useCallback(() => {
    if (securityQuery.isError) {
      refetchSecurityQuery().catch(() => undefined);
    }
    if (taxQuery.isError) {
      refetchTaxQuery().catch(() => undefined);
    }
  }, [refetchSecurityQuery, refetchTaxQuery, securityQuery.isError, taxQuery.isError]);

  return {
    isSecurityOn,
    hasSecurityStatus: securityQuery.data !== undefined,
    isTaxSubmitted,
    isTaxComplete,
    isTaxActionRequired: isTaxActionRequired(taxStatus),
    taxSubmissionMode:
      taxStatus === TaxOnboardingStatus.ResubmissionRequired ? tax.resubmissionMode : 'default',
    isTaxTreatyInfoRequired: taxStatus === TaxOnboardingStatus.AdditionalInfoRequired,
    completedCount: Number(isSecurityOn) + Number(isTaxSubmitted),
    isLoading: enabled && (securityQuery.isLoading || taxQuery.isLoading),
    isError: enabled && (securityQuery.isError || taxQuery.isLoadingError),
    isSecurityPolling,
    retry,
    refetchSecurity,
    startSecurityPolling,
    stopSecurityPolling,
  };
};
