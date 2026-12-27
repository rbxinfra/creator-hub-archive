import { useEffect, useState } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import type { TaxResubmissionMode } from '@modules/creator-wallets/consts/walletSetupNavigation';
import { useGetTaxOnboardingStatus } from '../queries/useGetTaxOnboardingStatus';
import {
  clearRecentTaxSubmission,
  readRecentTaxSubmission,
  recentTaxSubmissionKey,
  type RecentTaxSubmission,
} from '../utils/recentTaxSubmission';
import {
  getDisplayedTaxOnboardingStatus,
  isTaxActionRequired,
} from '../utils/taxDocumentationStatus';

export const TAX_SUBMISSION_POLL_INTERVAL_MS = 5_000;

type LocalTaxSubmission = {
  userId: number | undefined;
  submission: RecentTaxSubmission | null;
};

const readLocalTaxSubmission = (userId: number | undefined): LocalTaxSubmission => ({
  userId,
  submission: userId === undefined ? null : readRecentTaxSubmission(userId),
});

export const useTaxSubmissionStatus = ({
  enabled = true,
  showInvalidTaxInfo,
  hasOpenWallet,
  refetchWallet,
}: {
  enabled?: boolean;
  showInvalidTaxInfo?: boolean;
  hasOpenWallet: boolean;
  refetchWallet?: (options: { cancelRefetch: boolean }) => Promise<unknown>;
}) => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const [local, setLocal] = useState(() => readLocalTaxSubmission(userId));
  if (local.userId !== userId) {
    setLocal(readLocalTaxSubmission(userId));
  }
  const submission = local.userId === userId ? local.submission : null;
  useEffect(() => {
    if (userId === undefined) {
      return undefined;
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === recentTaxSubmissionKey(userId)) {
        setLocal(readLocalTaxSubmission(userId));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  const query = useGetTaxOnboardingStatus({
    enabled,
    refetchOnWindowFocus: 'always',
    refetchInterval: submission ? TAX_SUBMISSION_POLL_INTERVAL_MS : false,
  });
  const serverStatus = query.data?.onboardingStatus;
  const hasRecentCorrection = isTaxActionRequired(submission?.previousStatus);
  // An unknown wallet verdict can be a failed first read. Retry it within the correction window.
  const refreshWallet =
    hasRecentCorrection &&
    (hasOpenWallet || submission?.refreshWallet || showInvalidTaxInfo !== false)
      ? refetchWallet
      : undefined;
  const waitingForWallet = hasRecentCorrection && showInvalidTaxInfo === undefined;
  const isSuperseded =
    enabled &&
    submission !== null &&
    !waitingForWallet &&
    !refreshWallet &&
    query.dataUpdatedAt >= submission.submittedAt &&
    serverStatus !== undefined &&
    serverStatus !== submission.previousStatus;

  useEffect(() => {
    if (userId === undefined || !submission) {
      return undefined;
    }
    const finish = () => {
      setLocal({ userId, submission: clearRecentTaxSubmission(userId, submission) });
    };
    if (isSuperseded) {
      finish();
      return undefined;
    }
    const timeout = setTimeout(finish, Math.max(0, submission.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [isSuperseded, submission, userId]);

  useEffect(() => {
    if (!enabled || !refreshWallet) {
      return undefined;
    }
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshWallet({ cancelRefetch: false }).catch(() => undefined);
      }
    }, TAX_SUBMISSION_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [enabled, refreshWallet]);

  const resubmissionMode: TaxResubmissionMode =
    showInvalidTaxInfo === true ? 'walletResubmit' : 'resubmit';
  return {
    query,
    resubmissionMode,
    isPollingWallet: enabled && refreshWallet !== undefined,
    status: getDisplayedTaxOnboardingStatus(serverStatus, showInvalidTaxInfo),
  };
};
