import { getResponseFromError } from '@modules/clients/utils';

const MAX_SERVER_ERROR_RETRIES = 2;
/** Doubles after each retry, so retries wait 500ms and then 1s. */
const SERVER_ERROR_RETRY_BASE_DELAY_MS = 500;

const isServerError = (error: unknown): boolean =>
  (getResponseFromError(error)?.status ?? 0) >= 500;

const waitForRetry = (attempt: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, SERVER_ERROR_RETRY_BASE_DELAY_MS * 2 ** attempt);
  });

/**
 * The app-wide QueryClient disables retries, so one 5xx on any page of a license manager list
 * replaces the whole table with an error. Wrap each page request rather than retrying the query,
 * which would refetch every page that already loaded. 4xx responses won't change on retry.
 */
export const withServerErrorRetry = async <T>(
  request: () => Promise<T>,
  attempt = 0,
): Promise<T> => {
  try {
    return await request();
  } catch (error) {
    if (attempt >= MAX_SERVER_ERROR_RETRIES || !isServerError(error)) {
      throw error;
    }
    await waitForRetry(attempt);
    return withServerErrorRetry(request, attempt + 1);
  }
};
