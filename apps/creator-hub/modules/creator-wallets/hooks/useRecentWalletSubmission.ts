import { useCallback, useEffect, useState } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import type { OnboardingStatus } from '../types/creatorWalletsApi';
import {
  clearRecentWalletSubmission,
  RECENT_WALLET_SUBMISSION_MS,
  readRecentWalletSubmission,
  recordWalletSubmission,
  type RecentWalletSubmission,
} from '../utils/recentWalletSubmission';

type LocalSubmission = {
  userId: number | undefined;
  submission: RecentWalletSubmission | null;
  isSuperseded: boolean;
};

const readLocalSubmission = (userId: number | undefined): LocalSubmission => ({
  userId,
  submission: userId === undefined ? null : readRecentWalletSubmission(userId),
  isSuperseded: false,
});

/**
 * Bridges the delay between a KYC or RFI submission and the onboarding state reflecting it. For a
 * few minutes after the creator submits, a status still matching the one they submitted from is
 * reported as `underReview`, and so is any status fetched before the submission, such as one
 * another tab cached, since it cannot reflect it. Any other status takes over for good and clears
 * the record.
 */
export const useRecentWalletSubmission = (
  serverStatus: OnboardingStatus | null,
  serverStatusUpdatedAt: number,
) => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const [local, setLocal] = useState(() => readLocalSubmission(userId));
  if (local.userId !== userId) {
    setLocal(readLocalSubmission(userId));
  }
  const { submission, isSuperseded } = local;

  const expiresAt = submission?.expiresAt;
  useEffect(() => {
    if (expiresAt === undefined) {
      return undefined;
    }
    const timeout = setTimeout(
      () => setLocal((current) => ({ ...current, submission: null })),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [expiresAt]);

  const isLagging =
    submission !== null &&
    serverStatus !== null &&
    (serverStatus === submission.previousStatus ||
      serverStatusUpdatedAt < submission.expiresAt - RECENT_WALLET_SUBMISSION_MS);
  if (submission !== null && serverStatus !== null && !isLagging) {
    setLocal({ userId, submission: null, isSuperseded: true });
  }
  useEffect(() => {
    if (isSuperseded && userId !== undefined) {
      clearRecentWalletSubmission(userId);
    }
  }, [isSuperseded, userId]);

  const recordSubmission = useCallback(
    (previousStatus: OnboardingStatus | null) => {
      if (userId !== undefined) {
        setLocal({
          userId,
          submission: recordWalletSubmission(userId, previousStatus),
          isSuperseded: false,
        });
      }
    },
    [userId],
  );

  const status: OnboardingStatus | null = isLagging ? 'underReview' : serverStatus;
  return { status, recordSubmission };
};
