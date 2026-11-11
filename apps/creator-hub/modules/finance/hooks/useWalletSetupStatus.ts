import { useCallback, useEffect, useRef, useState } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import { AccessManagementClient } from '@modules/clients/accessManagement';
import { TaxOnboardingStatus } from '@modules/clients/creatorTaxApi';
import { creatorWalletsKeys } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { useGetTaxOnboardingStatus } from '@modules/devex/global/taxes/queries/useGetTaxOnboardingStatus';
import {
  clearRecentTaxSubmission,
  readRecentTaxSubmission,
  type RecentTaxSubmission,
} from '@modules/devex/global/taxes/utils/recentTaxSubmission';

export const SECURITY_POLL_INTERVAL_MS = 5_000;
export const SECURITY_POLL_TIMEOUT_MS = 5 * 60_000;
export const TAX_SUBMISSION_POLL_INTERVAL_MS = 5_000;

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

/** Statuses the tax service marks as action required; payouts are paused until the creator fixes them. */
export const isTaxActionRequired = (status: string | undefined): boolean =>
  status === TaxOnboardingStatus.CuringRequired ||
  status === TaxOnboardingStatus.ResubmissionRequired ||
  status === TaxOnboardingStatus.AdditionalInfoRequired;

export type WalletSetupStatus = {
  isSecurityOn: boolean;
  /** True once 2-step verification data is available, even if a later refetch failed. */
  hasSecurityStatus: boolean;
  isTaxSubmitted: boolean;
  isTaxComplete: boolean;
  isTaxActionRequired: boolean;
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

type LocalTaxSubmission = {
  userId: number | undefined;
  submission: RecentTaxSubmission | null;
  /** Set once the tax service reports a new status, so the stored record is removed too. */
  isSuperseded: boolean;
};

const readLocalTaxSubmission = (userId: number | undefined): LocalTaxSubmission => ({
  userId,
  submission: userId === undefined ? null : readRecentTaxSubmission(userId),
  isSuperseded: false,
});

/**
 * Tracks the self wallet's setup requirements: account security and tax
 * information. When either requirement changes, the onboarding state is refetched so the wallet
 * backend can move an `accountCreated` wallet to `verified` on read.
 *
 * The tax service takes a while to reflect a new tax form. For a few minutes after the creator
 * submits one, a status still matching the one they submitted from counts as in review, and the
 * status is polled until it changes.
 */
export const useWalletSetupStatus = ({ enabled }: { enabled: boolean }): WalletSetupStatus => {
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
  const [localTaxSubmission, setLocalTaxSubmission] = useState(() =>
    readLocalTaxSubmission(userId),
  );
  if (localTaxSubmission.userId !== userId) {
    setLocalTaxSubmission(readLocalTaxSubmission(userId));
  }
  const recentTaxSubmission = localTaxSubmission.submission;
  const taxQuery = useGetTaxOnboardingStatus({
    enabled,
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) =>
      recentTaxSubmission !== null &&
      query.state.data?.onboardingStatus === recentTaxSubmission.previousStatus
        ? TAX_SUBMISSION_POLL_INTERVAL_MS
        : false,
  });

  const isSecurityOn = securityQuery.data === true;
  const isSecurityPolling = isPollRequested && !isSecurityOn;
  const serverTaxStatus = taxQuery.data?.onboardingStatus;
  const isAwaitingTaxSubmission =
    recentTaxSubmission !== null && serverTaxStatus === recentTaxSubmission.previousStatus;
  const taxStatus = isAwaitingTaxSubmission ? TaxOnboardingStatus.InReview : serverTaxStatus;
  const isTaxSubmitted = isTaxInformationSubmitted(taxStatus);
  const isTaxComplete = taxStatus === TaxOnboardingStatus.Complete;

  const recentTaxSubmissionExpiresAt = recentTaxSubmission?.expiresAt;
  useEffect(() => {
    if (recentTaxSubmissionExpiresAt === undefined) {
      return undefined;
    }
    const timeout = setTimeout(
      () => setLocalTaxSubmission((current) => ({ ...current, submission: null })),
      Math.max(0, recentTaxSubmissionExpiresAt - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [recentTaxSubmissionExpiresAt]);

  // Any other status means the tax service has processed the submission, so it takes over for
  // good, even if the status later returns to the one the creator submitted from.
  if (
    recentTaxSubmission !== null &&
    serverTaxStatus !== undefined &&
    serverTaxStatus !== recentTaxSubmission.previousStatus
  ) {
    setLocalTaxSubmission({ userId, submission: null, isSuperseded: true });
  }
  const isTaxSubmissionSuperseded = localTaxSubmission.isSuperseded;
  useEffect(() => {
    if (isTaxSubmissionSuperseded && userId !== undefined) {
      clearRecentTaxSubmission(userId);
    }
  }, [isTaxSubmissionSuperseded, userId]);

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
        .invalidateQueries({ queryKey: creatorWalletsKeys.onboardingState() })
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
    isTaxTreatyInfoRequired: taxStatus === TaxOnboardingStatus.AdditionalInfoRequired,
    completedCount: Number(isSecurityOn) + Number(isTaxSubmitted),
    isLoading: enabled && (securityQuery.isLoading || taxQuery.isLoading),
    isError: enabled && (securityQuery.isError || taxQuery.isError),
    isSecurityPolling,
    retry,
    refetchSecurity,
    startSecurityPolling,
    stopSecurityPolling,
  };
};
