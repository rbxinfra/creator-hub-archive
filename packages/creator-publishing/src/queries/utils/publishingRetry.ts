import { getErrorCodeFromHttpResponse } from '../../Publishing/utils/getErrorCodeFromHttpResponse';
import { getResponseFromError } from '../../Questionnaire/clients/getResponseFromError';

const MaxRetries = 2;
const EligibilityMaxRetries = 4;
const RateLimitStatus = 429;
const RateLimitDelayMs = 5_000;
const ServerErrorDelayMs = 1_000;
const ForbiddenStatus = 403;
const PublicPublishEligibilityErrorCode = 2;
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

const isPublicPublishEligibilityError = (error: Error) =>
  getStatus(error) === ForbiddenStatus &&
  getErrorCodeFromHttpResponse(error) === PublicPublishEligibilityErrorCode;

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
        ? EligibilityRetryDelayMs * 2 ** attemptIndex
        : options.retryDelay(attemptIndex, error),
  };
};
