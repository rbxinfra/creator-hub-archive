import { getErrorCodeFromHttpResponse } from './getErrorCodeFromHttpResponse';

export enum PlaytesterErrorCode {
  AuthorizationDenied = 0,
  UniverseNotFound = 1,
  NotAuthorized = 2,
  InvalidPlaytesters = 48,
  // Note: this actually is only returned if the user has over the limit in ONE request rather than
  // total when taking into account existing playtesters, which should be impossible in the UI.  We
  // cover this case anyway, though.
  PlaytesterLimitExceeded = 49,
  PlaytesterSafetyCheckFailed = 51,
}

/** Shown once when playtester age verification comes back under nine. */
export const InviteAgeRequirementTranslationKey = 'Error.InviteEarlyTestersAgeRequirement';

export const getInviteErrorTranslationKey = (error: unknown): string => {
  switch (getErrorCodeFromHttpResponse(error)) {
    case PlaytesterErrorCode.PlaytesterSafetyCheckFailed:
      return 'Error.EarlyTesterOwnerNotEligible';
    case PlaytesterErrorCode.PlaytesterLimitExceeded:
      return 'Error.EarlyTesterLimitExceeded';
    case PlaytesterErrorCode.NotAuthorized:
    case PlaytesterErrorCode.AuthorizationDenied:
      return 'Error.AddEarlyTesterUnauthorized';
    case PlaytesterErrorCode.UniverseNotFound:
    case PlaytesterErrorCode.InvalidPlaytesters:
    case undefined:
    default:
      return 'Description.FailedToInvite';
  }
};

export default getInviteErrorTranslationKey;
