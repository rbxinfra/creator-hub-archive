import { TaxOnboardingStatus } from '@modules/clients/creatorTaxApi';

/**
 * How long a tax form the creator just submitted counts as submitted while the tax service still
 * reports the status it had before the submission.
 */
export const RECENT_TAX_SUBMISSION_MS = 5 * 60_000;

export const recentTaxSubmissionKey = (userId: number) => `creatorTax.${userId}.recentSubmission`;

export type RecentTaxSubmission = {
  /** The onboarding status the tax service reported when the creator submitted. */
  previousStatus: string;
  expiresAt: number;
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
      return null;
    }
    return { previousStatus: parsed.previousStatus, expiresAt };
  } catch {
    return null;
  }
};

export const recordTaxSubmission = (userId: number, previousStatus: string, now = Date.now()) => {
  // A form replaced while in review or complete is already submitted, so there is nothing to bridge.
  if (
    previousStatus === TaxOnboardingStatus.InReview ||
    previousStatus === TaxOnboardingStatus.Complete
  ) {
    return;
  }
  try {
    window.localStorage.setItem(
      recentTaxSubmissionKey(userId),
      JSON.stringify({ previousStatus, submittedAt: now }),
    );
  } catch {
    // Without site storage, the wallet shows the tax service's status as soon as it loads.
  }
};

export const clearRecentTaxSubmission = (userId: number) => {
  try {
    window.localStorage.removeItem(recentTaxSubmissionKey(userId));
  } catch {
    // Blocked site storage has nothing to remove.
  }
};
