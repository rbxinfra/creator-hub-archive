import type { OnboardingStatus } from '../types/creatorWalletsApi';

/**
 * How long a KYC or RFI submission the creator just made counts as under review while the
 * onboarding state still reports the status it had before the submission.
 */
export const RECENT_WALLET_SUBMISSION_MS = 5 * 60_000;

export const recentWalletSubmissionKey = (userId: number) =>
  `creatorWallets.${userId}.recentSubmission`;

export type RecentWalletSubmission = {
  /** The onboarding status reported when the creator submitted. */
  previousStatus: OnboardingStatus;
  expiresAt: number;
};

/** Only these statuses lag behind a submission; the others already reflect review or an outcome. */
const BridgeableStatuses: readonly OnboardingStatus[] = [
  'notStarted',
  'accountOnboardingInitiated',
  'requestedForInformation',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isBridgeableStatus = (value: unknown): value is OnboardingStatus =>
  BridgeableStatuses.some((status) => status === value);

/** Returns `null` when nothing is recorded, the record expired, or site storage is blocked. */
export const readRecentWalletSubmission = (
  userId: number,
  now = Date.now(),
): RecentWalletSubmission | null => {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(recentWalletSubmissionKey(userId)) ?? 'null',
    );
    if (
      !isRecord(parsed) ||
      !isBridgeableStatus(parsed.previousStatus) ||
      typeof parsed.submittedAt !== 'number'
    ) {
      return null;
    }
    const expiresAt = parsed.submittedAt + RECENT_WALLET_SUBMISSION_MS;
    // A submission time in the future means the clock moved, so the record is not trusted.
    if (parsed.submittedAt > now || expiresAt <= now) {
      return null;
    }
    return { previousStatus: parsed.previousStatus, expiresAt };
  } catch {
    return null;
  }
};

/** Returns the recorded submission, or `null` when the status needs no bridging. */
export const recordWalletSubmission = (
  userId: number,
  previousStatus: OnboardingStatus | null,
  now = Date.now(),
): RecentWalletSubmission | null => {
  if (!isBridgeableStatus(previousStatus)) {
    return null;
  }
  try {
    window.localStorage.setItem(
      recentWalletSubmissionKey(userId),
      JSON.stringify({ previousStatus, submittedAt: now }),
    );
  } catch {
    // Without site storage the record still bridges the current page, just not a reload.
  }
  return { previousStatus, expiresAt: now + RECENT_WALLET_SUBMISSION_MS };
};

export const clearRecentWalletSubmission = (userId: number) => {
  try {
    window.localStorage.removeItem(recentWalletSubmissionKey(userId));
  } catch {
    // Blocked site storage has nothing to remove.
  }
};
