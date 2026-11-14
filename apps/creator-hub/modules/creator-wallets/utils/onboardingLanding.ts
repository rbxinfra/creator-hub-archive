import type { OnboardingStatus } from '../types/creatorWalletsApi';

/**
 * - `start`: begin a new application. Only offered when the backend says onboarding has not started.
 * - `continue`: resume an application whose KYC has been initiated but not submitted.
 * - `rejected`: the application was rejected; onboarding cannot restart and the creator is sent to support.
 * - `rfi`, `review`, `wallet`: an application or wallet exists, so onboarding cannot restart.
 * - `identityRfi`: an application under review or a wallet needs information about the creator's legal name.
 * - `ineligible`: the creator cannot apply yet.
 * - `unknown`: an eligible creator's status is missing or unrecognized, so only reloading the status is offered.
 */
export type LandingAction =
  | 'start'
  | 'continue'
  | 'rejected'
  | 'rfi'
  | 'identityRfi'
  | 'review'
  | 'wallet'
  | 'ineligible'
  | 'unknown';

const LandingActionByStatus: Record<OnboardingStatus, LandingAction> = {
  notStarted: 'start',
  accountOnboardingInitiated: 'continue',
  underReview: 'review',
  requestedForInformation: 'rfi',
  accountCreated: 'wallet',
  verified: 'wallet',
  rejected: 'rejected',
};

/** Statuses whose landing action gives way to a pending legal name information request. */
export function canRequestIdentityInformation(status: OnboardingStatus | null): boolean {
  const statusAction = status === null ? null : LandingActionByStatus[status];
  return statusAction === 'review' || statusAction === 'wallet';
}

/**
 * Eligibility only gates starting or resuming an application; an existing application, a
 * rejection or a wallet wins. The backend omits the status for ineligible creators.
 */
export function getLandingAction(
  status: OnboardingStatus | null,
  isIneligible: boolean,
  hasIdentityRfi = false,
): LandingAction {
  if (status === null) {
    return isIneligible ? 'ineligible' : 'unknown';
  }
  if (hasIdentityRfi && canRequestIdentityInformation(status)) {
    return 'identityRfi';
  }
  const statusAction = LandingActionByStatus[status];
  return isIneligible && (statusAction === 'start' || statusAction === 'continue')
    ? 'ineligible'
    : statusAction;
}

/** The finance overview is hidden from creators whose landing page shows Coming soon. */
export const canViewWalletOverview = (status: OnboardingStatus | null, isIneligible: boolean) =>
  getLandingAction(status, isIneligible) !== 'ineligible';
