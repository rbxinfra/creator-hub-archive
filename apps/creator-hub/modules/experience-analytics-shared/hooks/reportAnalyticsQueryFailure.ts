import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import { isRAQIV2LoadingException } from '../utils/RAQIV2InternalException';
import reportAnalyticsRequestError from './reportAnalyticsRequestError';

const reportedFailures = new WeakSet<object>();

/** The identity belongs to a shared cache attempt or mapped item, not an observer. */
export const reportAnalyticsQueryFailure = (cause: unknown, identity: object): void => {
  if (
    isAnalyticsAbortError(cause) ||
    isRAQIV2LoadingException(cause) ||
    reportedFailures.has(identity)
  ) {
    return;
  }
  reportedFailures.add(identity);
  reportAnalyticsRequestError(cause);
};
