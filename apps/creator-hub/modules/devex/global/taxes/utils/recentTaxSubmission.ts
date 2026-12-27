import { TaxOnboardingStatus } from '@modules/clients/creatorTaxApi';
import { isTaxActionRequired } from './taxDocumentationStatus';

/** How long to refresh backend statuses after a tax submission. */
export const RECENT_TAX_SUBMISSION_MS = 5 * 60_000;

export const recentTaxSubmissionKey = (userId: number) => `creatorTax.${userId}.recentSubmission`;

export type RecentTaxSubmission = {
  /** The tax status the creator submitted the form to address. */
  previousStatus: string;
  submittedAt: number;
  expiresAt: number;
  refreshWallet: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Returns `null` when nothing is recorded, the record expired, or site storage is blocked. */
export const readRecentTaxSubmission = (
  userId: number,
  now = Date.now(),
): RecentTaxSubmission | null => {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(recentTaxSubmissionKey(userId)) ?? 'null',
    );
    if (
      !isRecord(parsed) ||
      typeof parsed.previousStatus !== 'string' ||
      typeof parsed.submittedAt !== 'number'
    ) {
      return null;
    }
    const expiresAt = parsed.submittedAt + RECENT_TAX_SUBMISSION_MS;
    // A submission time in the future means the clock moved, so the record is not trusted.
    if (parsed.submittedAt > now || expiresAt <= now) {
      window.localStorage.removeItem(recentTaxSubmissionKey(userId));
      return null;
    }
    return {
      previousStatus: parsed.previousStatus,
      submittedAt: parsed.submittedAt,
      refreshWallet: parsed.refreshWallet === true,
      expiresAt,
    };
  } catch {
    return null;
  }
};

export const recordTaxSubmission = (
  userId: number,
  previousStatus: string,
  {
    submittedAt = Date.now(),
    refreshWallet = false,
  }: { submittedAt?: number; refreshWallet?: boolean } = {},
) => {
  const recent = readRecentTaxSubmission(userId, submittedAt);
  let statusToRefresh = previousStatus;
  if (
    previousStatus === TaxOnboardingStatus.InReview ||
    previousStatus === TaxOnboardingStatus.Complete
  ) {
    // A voluntary replacement only extends polling when it follows an active correction.
    if (!recent || !isTaxActionRequired(recent.previousStatus)) {
      return;
    }
    statusToRefresh = recent.previousStatus;
  }
  try {
    window.localStorage.setItem(
      recentTaxSubmissionKey(userId),
      JSON.stringify({
        previousStatus: statusToRefresh,
        submittedAt,
        refreshWallet: refreshWallet || recent?.refreshWallet === true,
      }),
    );
  } catch {
    // Post-submission polling is optional when site storage is unavailable.
  }
};

/** Clears this submission and returns any newer record written by another tab instead. */
export const clearRecentTaxSubmission = (
  userId: number,
  submission: RecentTaxSubmission,
): RecentTaxSubmission | null => {
  const current = readRecentTaxSubmission(userId);
  if (
    !current ||
    current.submittedAt !== submission.submittedAt ||
    current.previousStatus !== submission.previousStatus ||
    current.refreshWallet !== submission.refreshWallet
  ) {
    return current;
  }
  try {
    window.localStorage.removeItem(recentTaxSubmissionKey(userId));
  } catch {
    // The current page can stop polling even if storage no longer allows writes.
  }
  return null;
};
