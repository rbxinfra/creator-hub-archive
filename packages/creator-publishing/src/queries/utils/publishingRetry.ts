import { getResponseFromError } from '../../Questionnaire/clients/getResponseFromError';

const MaxRetries = 2;
const RateLimitStatus = 429;
const RateLimitDelayMs = 5_000;
const ServerErrorDelayMs = 1_000;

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
