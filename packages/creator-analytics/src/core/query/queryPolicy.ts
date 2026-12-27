import { isRAQIQueryError } from '@rbx/analytics-query-gateway-helpers';
import { FetchError } from '@rbx/clients-core';
import type { AnalyticsChartResource, AnalyticsGranularity } from '../types/protocol';
import { MINUTE_MS } from '../utils/time';
import { isAceDagExecutionError } from './AceDagExecutionError';
import { AnalyticsValidationError } from './validateRequest';

const FIVE_MINUTES = 5;
const SIXTY_MINUTES = 60;
const EXPONENTIAL_BASE = 2;

export const AnalyticsQueryStaleTime = FIVE_MINUTES * MINUTE_MS;
export const AnalyticsQueryGcTime = SIXTY_MINUTES * MINUTE_MS;
export const AnalyticsQueryMaxNetworkRetries = 2;

const FETCH_ERROR_NAME = 'FetchError';
const ABORT_ERROR_NAME = 'AbortError';
const HTTP_FORBIDDEN = 403;
const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 5000;
const JITTER_MINIMUM = 0.75;
const JITTER_RANGE = 0.5;
const QUERY_KEY_VERSION = 2;
const SORT_BEFORE = -1;

export const RaqiV2QueryKeyRoot = ['analytics', 'raqi', QUERY_KEY_VERSION] as const;

// A host and its gateway can load different copies of @rbx/clients-core; instanceof alone
// would classify a retryable FetchError from the other copy as unknown.
export const isAnalyticsFetchError = (error: unknown): boolean =>
  error instanceof FetchError || (error instanceof Error && error.name === FETCH_ERROR_NAME);

export const isAnalyticsAbortError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === ABORT_ERROR_NAME;

const isResponseLike = (value: unknown): value is { readonly status?: number } =>
  typeof value === 'object' && value !== null && 'status' in value;

export const getResponseStatusFromError = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  if ('response' in error && isResponseLike(error.response)) {
    return typeof error.response.status === 'number' ? error.response.status : undefined;
  }
  if ('json' in error && isResponseLike(error)) {
    return typeof error.status === 'number' ? error.status : undefined;
  }
  return undefined;
};

const hasHttpResponse = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  if ('response' in error && typeof error.response === 'object' && error.response !== null) {
    return true;
  }
  return 'json' in error;
};

export type AnalyticsQueryErrorKind =
  | 'forbidden'
  | 'validation'
  | 'network'
  | 'backend'
  | 'unknown';

export type AnalyticsQueryError = (
  | {
      kind: Exclude<AnalyticsQueryErrorKind, 'validation'>;
      cause: unknown;
    }
  | {
      kind: 'validation';
      cause: AnalyticsValidationError;
    }
) & {
  retryable: boolean;
  statusCode?: number;
};

const isValidationError = (cause: unknown): cause is AnalyticsValidationError =>
  cause instanceof AnalyticsValidationError;

export const toCoreAnalyticsQueryError = (cause: unknown): AnalyticsQueryError => {
  const statusCode = getResponseStatusFromError(cause);
  if (statusCode === HTTP_FORBIDDEN) {
    return {
      kind: 'forbidden',
      retryable: false,
      cause,
      statusCode,
    };
  }

  if (isValidationError(cause)) {
    return { kind: 'validation', retryable: false, cause };
  }

  if (hasHttpResponse(cause)) {
    return {
      kind: 'backend',
      retryable: false,
      cause,
      statusCode,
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

export const shouldRetryCoreAnalyticsQuery = (failureCount: number, error: unknown): boolean =>
  failureCount < AnalyticsQueryMaxNetworkRetries && toCoreAnalyticsQueryError(error).retryable;

export const getAnalyticsQueryRetryDelay = (failureCount: number): number => {
  const exponentialDelay = Math.min(
    BASE_RETRY_DELAY_MS * EXPONENTIAL_BASE ** failureCount,
    MAX_RETRY_DELAY_MS,
  );
  return exponentialDelay * (JITTER_MINIMUM + Math.random() * JITTER_RANGE);
};

export type CoreClientCacheStatus = 'hit' | 'miss' | 'disabled';

export type CoreQueryAttemptTracking = {
  queryHash: string;
  fetched: boolean;
  version: number;
  wasFetching: boolean;
};

export const initialQueryAttemptTracking = (
  queryHash: string,
  isFetching: boolean,
): CoreQueryAttemptTracking => ({
  queryHash,
  fetched: isFetching,
  version: 0,
  wasFetching: isFetching,
});

export const trackQueryAttempt = (
  previous: CoreQueryAttemptTracking,
  queryHash: string,
  isFetching: boolean,
): CoreQueryAttemptTracking => {
  if (previous.queryHash !== queryHash) {
    return {
      queryHash,
      fetched: isFetching,
      version: previous.version + 1,
      wasFetching: isFetching,
    };
  }
  const fetched = previous.fetched || isFetching;
  const version = isFetching && !previous.wasFetching ? previous.version + 1 : previous.version;
  if (fetched === previous.fetched && version === previous.version) {
    return previous.wasFetching === isFetching
      ? previous
      : { ...previous, wasFetching: isFetching };
  }
  return { ...previous, fetched, version, wasFetching: isFetching };
};

export const getQueryClientCacheStatus = ({
  ignoreCache,
  fetched,
  hasData,
}: {
  readonly ignoreCache: boolean;
  readonly fetched: boolean;
  readonly hasData: boolean;
}): CoreClientCacheStatus | undefined => {
  if (ignoreCache) {
    return 'disabled';
  }
  if (fetched) {
    return 'miss';
  }
  return hasData ? 'hit' : undefined;
};

export type CoreSemanticQueryRequestShape<
  TMetric,
  TTimeSpec,
  TMetricVariant,
  TGranularity extends string = AnalyticsGranularity,
  TDimension extends string = string,
  TFilter = unknown,
  TResource extends Pick<AnalyticsChartResource, 'id' | 'type'> = Pick<
    AnalyticsChartResource,
    'id' | 'type'
  >,
> = {
  resource: Pick<TResource, 'id' | 'type'>;
  metric: TMetric;
  timeSpec: TTimeSpec;
  metricVariant?: TMetricVariant;
  granularity: TGranularity;
  breakdown?: TDimension[];
  filter?: TFilter;
  limit?: number;
};

export const getSemanticAnalyticsQueryRequest = <
  TRequest extends {
    readonly resource: Pick<AnalyticsChartResource, 'id' | 'type'>;
    readonly metric: unknown;
    readonly timeSpec: unknown;
    readonly metricVariant?: unknown;
    readonly granularity: string;
    readonly breakdown?: readonly string[];
    readonly filter?: unknown;
    readonly limit?: number;
  },
>(
  request: TRequest,
): CoreSemanticQueryRequestShape<
  TRequest['metric'],
  TRequest['timeSpec'],
  TRequest['metricVariant'],
  TRequest['granularity'],
  NonNullable<TRequest['breakdown']>[number],
  TRequest['filter'],
  TRequest['resource']
> => ({
  resource: {
    id: request.resource.id,
    type: request.resource.type,
  },
  metric: request.metric,
  timeSpec: request.timeSpec,
  ...(request.metricVariant === undefined ? {} : { metricVariant: request.metricVariant }),
  granularity: request.granularity,
  ...(request.breakdown === undefined
    ? {}
    : {
        breakdown: Array.from(request.breakdown).sort((left, right) =>
          left < right ? SORT_BEFORE : left > right ? 1 : 0,
        ),
      }),
  ...(request.filter === undefined ? {} : { filter: request.filter }),
  ...(request.limit === undefined ? {} : { limit: request.limit }),
});

export const getExecutionAnalyticsQueryRequest = <
  TRequest extends {
    readonly resource: Pick<AnalyticsChartResource, 'id' | 'type'>;
    readonly metric: unknown;
    readonly timeSpec: unknown;
    readonly metricVariant?: unknown;
    readonly granularity: string;
    readonly breakdown?: readonly string[];
    readonly filter?: unknown;
    readonly limit?: number;
  },
>(
  request: TRequest,
): CoreSemanticQueryRequestShape<
  TRequest['metric'],
  TRequest['timeSpec'],
  TRequest['metricVariant'],
  TRequest['granularity'],
  NonNullable<TRequest['breakdown']>[number],
  TRequest['filter'],
  TRequest['resource']
> => ({
  ...getSemanticAnalyticsQueryRequest(request),
  ...(request.breakdown === undefined ? {} : { breakdown: [...request.breakdown] }),
});

/** Shared cache/focus/retry policy, including optional host-provided overlays. */
export const coreChartQueryPolicy = {
  staleTime: AnalyticsQueryStaleTime,
  gcTime: AnalyticsQueryGcTime,
  retry: shouldRetryCoreAnalyticsQuery,
  retryDelay: getAnalyticsQueryRetryDelay,
  refetchOnWindowFocus: false,
} as const;
