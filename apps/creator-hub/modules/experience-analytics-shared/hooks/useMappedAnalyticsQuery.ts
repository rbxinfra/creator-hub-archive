import { useCallback, useEffect, useMemo } from 'react';
import { toCoreAnalyticsQueryError } from '@rbx/creator-analytics/core';
import type { AnalyticsQueryError } from '@rbx/creator-analytics/core';
import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import { isRAQIV2LoadingException } from '../utils/RAQIV2InternalException';
import type {
  AnalyticsQueryDefinition,
  AnalyticsQueryExecutionContext,
  AnalyticsQueryObserverMetadata,
  AnalyticsQueryKeyInput,
  AnalyticsQueryKeyRoot,
} from './analyticsQueryTypes';
import { reportAnalyticsQueryFailure } from './reportAnalyticsQueryFailure';
import { useAnalyticsQueryCore } from './useAnalyticsQuery';

export type AnalyticsQueryId = string | number;

export type MappedAnalyticsQueryExecutionResult<
  Id extends AnalyticsQueryId,
  Data,
  ErrorType = unknown,
> = {
  data: ReadonlyMap<Id, Data | null>;
  errorsById?: ReadonlyMap<Id, ErrorType>;
};

export type MappedAnalyticsQueryDefinition<Input, Id extends AnalyticsQueryId, Data> = {
  keyRoot: AnalyticsQueryKeyRoot;
  execute: (
    input: Input,
    ids: readonly Id[],
    context: AnalyticsQueryExecutionContext,
  ) => Promise<MappedAnalyticsQueryExecutionResult<Id, Data>>;
  staleTime?: number;
  ignoreCache?: boolean;
};

type MappedAnalyticsQueryInput<Input, Id extends AnalyticsQueryId> = {
  input: Input;
  ids: readonly Id[];
};

export type MappedAnalyticsQueryResult<
  Id extends AnalyticsQueryId,
  Data,
> = AnalyticsQueryObserverMetadata & {
  data: ReadonlyMap<Id, Data | null>;
  errorsById: ReadonlyMap<Id, AnalyticsQueryError>;
  refreshErrorsById?: ReadonlyMap<Id, AnalyticsQueryError>;
} & (
    | { status: 'pending' | 'success' | 'partial'; requestError: null }
    | { status: 'error'; requestError: AnalyticsQueryError | null }
  );

type UseMappedAnalyticsQueryOptions<Input, Id extends AnalyticsQueryId, Data> = {
  definition: MappedAnalyticsQueryDefinition<Input, Id, Data>;
  input: Input & AnalyticsQueryKeyInput<Input>;
  ids: readonly Id[];
  enabled?: boolean;
};

const getAnalyticsQueryIdKey = (id: AnalyticsQueryId): string => `${typeof id}:${String(id)}`;

const hasPartialErrors = <Id extends AnalyticsQueryId, Data>(
  result: MappedAnalyticsQueryExecutionResult<Id, Data>,
): boolean => (result.errorsById?.size ?? 0) > 0;

class MappedAnalyticsQueryAllFailedError extends Error {
  readonly errorsByIdKey: ReadonlyMap<string, AnalyticsQueryError>;

  constructor(errorsById: ReadonlyMap<AnalyticsQueryId, AnalyticsQueryError>) {
    super('Every mapped analytics request failed');
    this.name = 'MappedAnalyticsQueryAllFailedError';
    this.errorsByIdKey = new Map(
      Array.from(errorsById, ([id, error]) => [getAnalyticsQueryIdKey(id), error]),
    );
  }
}

const mergeMappedAnalyticsResults = <Id extends AnalyticsQueryId, Data>(
  ids: readonly Id[],
  incoming: ReadonlyMap<Id, Data | null>,
  errorsById: ReadonlyMap<Id, AnalyticsQueryError>,
  cached?: ReadonlyMap<Id, Data | null>,
) => {
  // Throwing preserves the whole cached result. A revoked ID must be removed even
  // when every request failed, so later transient failures cannot bring it back.
  const allFailed = ids.length > 0 && errorsById.size === ids.length;
  const mustRedact =
    cached !== undefined &&
    Array.from(errorsById.values()).some((error) => error.kind === 'forbidden');
  if (allFailed && !mustRedact) {
    throw new MappedAnalyticsQueryAllFailedError(errorsById);
  }

  const data = new Map<Id, Data | null>();
  for (const id of ids) {
    const error = errorsById.get(id);
    // A successful null is authoritative. A failed ID can retain its value unless access was denied.
    const value = error ? cached?.get(id) : incoming.get(id);
    data.set(id, error?.kind === 'forbidden' ? null : (value ?? null));
  }
  return { data, errorsById };
};

const reportIdentities = new WeakMap<object, Map<string, object>>();
const getReportIdentity = (owner: object, id: AnalyticsQueryId): object => {
  let identities = reportIdentities.get(owner);
  if (!identities) {
    identities = new Map();
    reportIdentities.set(owner, identities);
  }
  const key = getAnalyticsQueryIdKey(id);
  let identity = identities.get(key);
  if (!identity) {
    identity = {};
    identities.set(key, identity);
  }
  return identity;
};

const canonicalizeIds = <Id extends AnalyticsQueryId>(ids: readonly Id[]): readonly Id[] =>
  Array.from(new Set(ids)).sort((left, right) => {
    const leftKey = getAnalyticsQueryIdKey(left);
    const rightKey = getAnalyticsQueryIdKey(right);
    return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
  });

const normalizeErrors = <Id extends AnalyticsQueryId>(
  errorsById: ReadonlyMap<Id, unknown> | undefined,
): ReadonlyMap<Id, AnalyticsQueryError> =>
  new Map(
    Array.from(errorsById ?? [])
      .filter(([, error]) => !isRAQIV2LoadingException(error))
      .map(([id, error]) => [id, toCoreAnalyticsQueryError(error)] as const),
  );

const getAllFailedErrors = <Id extends AnalyticsQueryId>(
  cause: unknown,
  ids: readonly Id[],
): ReadonlyMap<Id, AnalyticsQueryError> | undefined => {
  if (!(cause instanceof MappedAnalyticsQueryAllFailedError)) {
    return undefined;
  }
  const errorsById = new Map<Id, AnalyticsQueryError>();
  ids.forEach((id) => {
    const error = cause.errorsByIdKey.get(getAnalyticsQueryIdKey(id));
    if (error !== undefined) {
      errorsById.set(id, error);
    }
  });
  return errorsById;
};

/**
 * Executes one query per canonical ID set.
 *
 * Array order and duplicates do not affect request identity. Consumers that
 * need caller-defined ordering should project the returned Map with their
 * original ID array. Gate loading prerequisites with `enabled` or represent
 * their readiness in `input`; loading exceptions are not polled by retries.
 */
const useMappedAnalyticsQuery = <Input, Id extends AnalyticsQueryId, Data>({
  definition,
  input,
  ids,
  enabled = true,
}: UseMappedAnalyticsQueryOptions<Input, Id, Data>): MappedAnalyticsQueryResult<Id, Data> => {
  const canonicalIds = useMemo(() => canonicalizeIds(ids), [ids]);
  const queryInput = useMemo(() => ({ input, ids: canonicalIds }), [canonicalIds, input]);
  const { execute, keyRoot, staleTime, ignoreCache } = definition;
  const queryDefinition = useMemo<
    AnalyticsQueryDefinition<
      MappedAnalyticsQueryInput<Input, Id>,
      MappedAnalyticsQueryExecutionResult<Id, Data, AnalyticsQueryError>
    >
  >(
    () => ({
      keyRoot,
      staleTime,
      ignoreCache,
      execute: async ({ input: queryInputValue, ids: queryIds }, context) => {
        const result = await execute(queryInputValue, queryIds, context);
        const hasLoadingException = Array.from(result.errorsById ?? []).some(([, error]) =>
          isRAQIV2LoadingException(error),
        );
        if (hasLoadingException) {
          throw new Error('Resource not loaded yet in useMappedAnalyticsQuery');
        }
        const requestedErrors = new Map(
          queryIds
            .filter((id) => result.errorsById?.has(id))
            .map((id) => [id, result.errorsById?.get(id)]),
        );
        const cancelled = Array.from(requestedErrors.values()).find(isAnalyticsAbortError);
        if (cancelled !== undefined) {
          throw cancelled instanceof Error
            ? cancelled
            : new DOMException('Analytics request cancelled', 'AbortError');
        }
        const errorsById = normalizeErrors(requestedErrors);
        if (errorsById.size > 0) {
          context.onPartialFailure();
        }
        return mergeMappedAnalyticsResults(
          queryIds,
          result.data,
          errorsById,
          context.cachedData?.data,
        );
      },
    }),
    [execute, keyRoot, staleTime, ignoreCache],
  );
  const shouldReportError = useCallback(
    (error: unknown) => !(error instanceof MappedAnalyticsQueryAllFailedError),
    [],
  );
  const query = useAnalyticsQueryCore({
    definition: queryDefinition,
    input: queryInput,
    enabled: enabled && canonicalIds.length > 0,
    shouldReportError,
    hasPartialErrors,
  });
  const emptyData = useMemo<ReadonlyMap<Id, Data | null>>(() => new Map(), []);
  const emptyErrors = useMemo<ReadonlyMap<Id, AnalyticsQueryError>>(() => new Map(), []);
  const executionResult = query.data;
  const data = executionResult?.data ?? emptyData;
  const errorsById = executionResult?.errorsById ?? emptyErrors;
  const refreshErrorCause = query.refreshError?.cause;
  const refreshErrorsById = useMemo(
    () => getAllFailedErrors(refreshErrorCause, canonicalIds),
    [canonicalIds, refreshErrorCause],
  );
  const queryErrorCause = query.status === 'error' ? query.error.cause : undefined;
  const allFailedErrors = useMemo(
    () => getAllFailedErrors(queryErrorCause, canonicalIds),
    [canonicalIds, queryErrorCause],
  );
  const reportingErrors = refreshErrorsById ?? allFailedErrors ?? errorsById;
  const reportingOwner =
    refreshErrorCause instanceof MappedAnalyticsQueryAllFailedError
      ? refreshErrorCause
      : queryErrorCause instanceof MappedAnalyticsQueryAllFailedError
        ? queryErrorCause
        : errorsById;
  useEffect(() => {
    reportingErrors.forEach((error, id) =>
      reportAnalyticsQueryFailure(error.cause, getReportIdentity(reportingOwner, id)),
    );
  }, [reportingErrors, reportingOwner]);
  const queryStatus = query.status;
  const queryError = queryStatus === 'error' ? query.error : undefined;
  const metadata = useMemo(
    () => ({
      requestVersion: query.requestVersion,
      isRefreshing: query.isRefreshing,
      queryIdentity: query.queryIdentity,
      source: query.source,
      refresh: query.refresh,
      refreshError: refreshErrorsById === undefined ? query.refreshError : undefined,
      refreshErrorsById,
    }),
    [
      query.requestVersion,
      query.isRefreshing,
      query.queryIdentity,
      query.refresh,
      query.refreshError,
      query.source,
      refreshErrorsById,
    ],
  );

  return useMemo(() => {
    if (canonicalIds.length === 0) {
      return {
        ...metadata,
        status: 'success',
        data: emptyData,
        errorsById: emptyErrors,
        requestError: null,
      };
    }

    if (queryStatus === 'error') {
      return {
        ...metadata,
        status: 'error',
        data,
        errorsById: allFailedErrors ?? errorsById,
        requestError: allFailedErrors === undefined ? (queryError ?? null) : null,
      };
    }

    if (errorsById.size === 0) {
      return { ...metadata, status: queryStatus, data, errorsById, requestError: null };
    }

    return {
      ...metadata,
      status: errorsById.size === canonicalIds.length ? 'error' : 'partial',
      data,
      errorsById,
      requestError: null,
    };
  }, [
    allFailedErrors,
    canonicalIds,
    data,
    emptyData,
    emptyErrors,
    errorsById,
    metadata,
    queryError,
    queryStatus,
  ]);
};

export default useMappedAnalyticsQuery;
