import { FetchError } from '@rbx/clients-core';
import { isRAQIQueryError } from '@modules/clients/analytics';
import { getResponseFromError } from '@modules/clients/utils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import { isAceDagExecutionError } from '../utils/AceDagExecutionError';
import { RAQIV2ValidationError } from '../utils/validateRAQIV2Request';

export const AnalyticsQueryStaleTime = 5 * 60 * 1000;
export const AnalyticsQueryGcTime = 60 * 60 * 1000;
export const AnalyticsQueryMaxNetworkRetries = 2;

const FetchErrorName = 'FetchError';
const BaseRetryDelayMs = 500;
const MaxRetryDelayMs = 5000;
const JitterMinimum = 0.75;
const JitterRange = 0.5;

/**
 * Match `FetchError` by `name`, not only `instanceof`. Generated clients
 * re-export that class from possibly duplicate `@rbx/clients-core` copies.
 */
export const isAnalyticsFetchError = (error: unknown): boolean =>
  error instanceof FetchError || (error instanceof Error && error.name === FetchErrorName);

export type AnalyticsQueryErrorKind =
  | 'forbidden'
  | 'validation'
  | 'network'
  | 'backend'
  | 'unknown';

export type AnalyticsQueryError = {
  kind: AnalyticsQueryErrorKind;
  retryable: boolean;
  cause: unknown;
  statusCode?: number;
};

export const toAnalyticsQueryError = (cause: unknown): AnalyticsQueryError => {
  const response = getResponseFromError(cause);
  if (response?.status === HttpStatusCodes.FORBIDDEN) {
    return {
      kind: 'forbidden',
      retryable: false,
      cause,
      statusCode: response.status,
    };
  }

  if (cause instanceof RAQIV2ValidationError) {
    return { kind: 'validation', retryable: false, cause };
  }

  if (response) {
    return {
      kind: 'backend',
      retryable: false,
      cause,
      statusCode: response.status,
    };
  }

  if (isRAQIQueryError(cause) || isAceDagExecutionError(cause)) {
    return { kind: 'backend', retryable: false, cause };
  }

  if (isAnalyticsFetchError(cause)) {
    return { kind: 'network', retryable: true, cause };
  }

  return { kind: 'unknown', retryable: false, cause };
};

export const shouldRetryAnalyticsQuery = (failureCount: number, error: unknown): boolean =>
  failureCount < AnalyticsQueryMaxNetworkRetries && toAnalyticsQueryError(error).retryable;

export const getAnalyticsQueryRetryDelay = (failureCount: number): number => {
  const exponentialDelay = Math.min(BaseRetryDelayMs * 2 ** failureCount, MaxRetryDelayMs);
  return exponentialDelay * (JitterMinimum + Math.random() * JitterRange);
};
