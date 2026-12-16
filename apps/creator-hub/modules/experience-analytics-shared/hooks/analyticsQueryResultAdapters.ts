import type { AnalyticsQueryError } from '@rbx/creator-analytics/core';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import type { AnalyticsQueryResult } from './analyticsQueryTypes';
import type { AnalyticsQueryId, MappedAnalyticsQueryResult } from './useMappedAnalyticsQuery';

const getErrorInstance = (error: AnalyticsQueryError | null): Error | null =>
  error?.cause instanceof Error ? error.cause : null;

export const getLatestAnalyticsQueryError = <Data>(result: AnalyticsQueryResult<Data>) =>
  result.refreshError ?? result.error;

/** A failed refresh can retain values, but its errors supersede those of the previous attempt. */
export const getLatestMappedAnalyticsQueryErrors = <Id extends AnalyticsQueryId, Data>(
  result: MappedAnalyticsQueryResult<Id, Data>,
) => {
  const requestError = result.refreshError ?? result.requestError;
  const errorsById = result.refreshErrorsById ?? result.errorsById;
  const failures = requestError ? [requestError] : Array.from(errorsById.values());
  return {
    requestError,
    errorsById,
    hasForbidden: failures.some((error) => error.kind === 'forbidden'),
    hasNonForbiddenFailure: failures.some((error) => error.kind !== 'forbidden'),
  };
};

export const analyticsQueryResultToGenericChartState = <Data>(
  result: AnalyticsQueryResult<Data>,
): GenericChartState => {
  const error = getLatestAnalyticsQueryError(result);
  return {
    isDataLoading: result.status === 'pending',
    isResponseFailed: error != null,
    isUserForbidden: error?.kind === 'forbidden',
    error: getErrorInstance(error ?? null),
  };
};

export const mappedAnalyticsQueryResultToGenericChartState = <Id extends AnalyticsQueryId, Data>(
  result: MappedAnalyticsQueryResult<Id, Data>,
): GenericChartState => {
  const { requestError, errorsById } = getLatestMappedAnalyticsQueryErrors(result);
  const allIdsForbidden =
    (result.status === 'error' || result.refreshErrorsById !== undefined) &&
    errorsById.size > 0 &&
    Array.from(errorsById.values()).every((error) => error.kind === 'forbidden');
  return {
    isDataLoading: result.status === 'pending',
    isResponseFailed:
      result.status === 'error' ||
      result.status === 'partial' ||
      requestError != null ||
      errorsById.size > 0,
    isUserForbidden: requestError?.kind === 'forbidden' || allIdsForbidden,
    error: getErrorInstance(requestError ?? errorsById.values().next().value ?? null),
  };
};
