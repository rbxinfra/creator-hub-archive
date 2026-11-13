import { useCallback, useEffect, useState } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import type { OnboardingStatus } from '../types/creatorWalletsApi';
import {
  clearRecentWalletSubmission,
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
 * reported as `underReview`. Any other status takes over for good and clears the record.
 */
export const useRecentWalletSubmission = (serverStatus: OnboardingStatus | null) => {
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

  if (submission !== null && serverStatus !== null && serverStatus !== submission.previousStatus) {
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

  const status: OnboardingStatus | null =
    submission !== null && serverStatus === submission.previousStatus
      ? 'underReview'
      : serverStatus;
  return { status, recordSubmission };
};
