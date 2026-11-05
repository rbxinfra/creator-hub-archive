import { getErrorCodeFromHttpResponse } from '../../Publishing/utils/getErrorCodeFromHttpResponse';
import { getResponseFromError } from '../../Questionnaire/clients/getResponseFromError';

const MaxRetries = 2;
const EligibilityMaxRetries = 4;
const RateLimitStatus = 429;
const RateLimitDelayMs = 5_000;
const ServerErrorDelayMs = 1_000;
const ForbiddenStatus = 403;
const PublicPublishEligibilityErrorCode = 2;
const ActivationEligibilityErrorCode = 3;
const EligibilityRetryDelayMs = 3_000;

const getStatus = (error: Error): unknown =>
  getResponseFromError(error)?.status ?? ('status' in error ? error.status : undefined);

// Retry individual requests so a successful rating submission is not repeated.
export const getPublishingMutationRetryOptions = (statuses: number[] = [RateLimitStatus]) => ({
  retry: (failureCount: number, error: Error) => {
    const status = getStatus(error);
    return failureCount < MaxRetries && typeof status === 'number' && statuses.includes(status);
  },
  retryDelay: (attemptIndex: number, error: Error) =>
    (getStatus(error) === RateLimitStatus ? RateLimitDelayMs : ServerErrorDelayMs) *
    2 ** attemptIndex,
});

const isEligibilityError = (error: unknown, code: number) =>
  error instanceof Error &&
  getStatus(error) === ForbiddenStatus &&
  getErrorCodeFromHttpResponse(error) === code;

const isPublicPublishEligibilityError = (error: unknown) =>
  isEligibilityError(error, PublicPublishEligibilityErrorCode);

const getEligibilityRetryDelay = (attemptIndex: number) =>
  EligibilityRetryDelayMs * 2 ** attemptIndex;

const RatingPropagationErrorCodes = {
  audience: PublicPublishEligibilityErrorCode,
  activation: ActivationEligibilityErrorCode,
} as const;

/** Total wait of the eligibility retries; a rating older than this has had time to propagate. */
export const RatingPropagationWindowMs = EligibilityRetryDelayMs * (2 ** EligibilityMaxRetries - 1);

/** Whether a publish request rejected publication because the experience doesn't look rated yet. */
export const isRatingPropagationError = (
  error: unknown,
  request: keyof typeof RatingPropagationErrorCodes,
) => isEligibilityError(error, RatingPropagationErrorCodes[request]);

export const getAudienceMutationRetryOptions = () => {
  const options = getPublishingMutationRetryOptions([RateLimitStatus, 500]);
  return {
    // Develop can return code 2 while a newly submitted maturity rating is propagating.
    // Bound retries because the same code can also represent a lasting eligibility failure.
    retry: (failureCount: number, error: Error) =>
      options.retry(failureCount, error) ||
      (failureCount < EligibilityMaxRetries && isPublicPublishEligibilityError(error)),
    retryDelay: (attemptIndex: number, error: Error) =>
      isPublicPublishEligibilityError(error)
        ? getEligibilityRetryDelay(attemptIndex)
        : options.retryDelay(attemptIndex, error),
  };
};

// Activation can still see a rating submitted seconds ago as unrated after the audience update
// passed (develop's publish gates read ratings through per-pod caches), so retry its code 3 on the
// audience update's schedule. Use it only right after rating, so a lasting code 3 fails fast.
export const retryActivationWhileRatingPropagates = async (activate: () => Promise<void>) => {
  for (let attemptIndex = 0; attemptIndex < EligibilityMaxRetries; attemptIndex += 1) {
    try {
      await activate();
      return;
    } catch (error) {
      if (!isRatingPropagationError(error, 'activation')) {
        throw error;
      }
    }
    await new Promise((resolve) => {
      setTimeout(resolve, getEligibilityRetryDelay(attemptIndex));
    });
  }
  await activate();
};
