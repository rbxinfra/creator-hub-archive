import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AnalyticsQueryGcTime,
  AnalyticsQueryStaleTime,
  getAnalyticsQueryRetryDelay,
  initialQueryAttemptTracking,
  isAnalyticsAbortError,
  shouldRetryCoreAnalyticsQuery,
  toCoreAnalyticsQueryError,
  trackQueryAttempt,
} from '@rbx/creator-analytics/core';
import { assertAnalyticsTransportScope } from '@modules/charts-generic/utils/assertAnalyticsTransportScope';
import { clearForbiddenQueryData } from '@modules/charts-generic/utils/clearForbiddenQueryData';
import { isRAQIV2LoadingException } from '../utils/RAQIV2InternalException';
import type {
  AnalyticsQueryDefinition,
  AnalyticsQueryKeyInput,
  AnalyticsQueryResult,
} from './analyticsQueryTypes';
import { reportAnalyticsQueryFailure } from './reportAnalyticsQueryFailure';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';

type QueryEnvelope<Input, Data> = { input: Input; data: Data };

type UseAnalyticsQueryCoreOptions<Input, Data> = {
  definition: AnalyticsQueryDefinition<Input, Data>;
  input: Input;
  enabled?: boolean;
  retryOnMount?: boolean;
  shouldReportError?: (error: unknown) => boolean;
  hasPartialErrors?: (data: Data) => boolean;
};

type UseAnalyticsQueryOptions<Input, Data> = Omit<
  UseAnalyticsQueryCoreOptions<Input, Data>,
  'input' | 'shouldReportError' | 'hasPartialErrors'
> & {
  input: Input & AnalyticsQueryKeyInput<Input>;
};

const alwaysReportError = (): boolean => true;
const gatewayFreshUntil = new WeakMap<object, number>();
const incompleteResults = new WeakSet<object>();

/** Executes a domain query under the same user, build, environment and route scope as charts. */
export const useAnalyticsQueryCore = <Input, Data>({
  definition,
  input,
  enabled = true,
  retryOnMount = false,
  shouldReportError = alwaysReportError,
  hasPartialErrors,
}: UseAnalyticsQueryCoreOptions<Input, Data>): AnalyticsQueryResult<Data> => {
  const scope = useRAQIV2ExecutionScope(enabled);
  const queryClient = useQueryClient();
  const queryKey = [...definition.keyRoot, scope, input] as const;
  const queryKeyHash = hashKey(queryKey);
  const queryIdentity = useMemo(() => ({ keyHash: queryKeyHash }), [queryKeyHash]);
  const staleTime = definition.staleTime ?? AnalyticsQueryStaleTime;
  const query = useQuery({
    queryKey,
    queryFn: async (context): Promise<QueryEnvelope<Input, Data>> => {
      const { signal } = context;
      clearForbiddenQueryData(context);
      assertAnalyticsTransportScope(signal, scope.mrRouterEnv);
      const state = queryClient.getQueryState<QueryEnvelope<Input, Data>>(queryKey);
      let freshUntil = Date.now() + staleTime;
      const data = await definition.execute(input, {
        signal,
        scope,
        cachedData: state?.data?.data,
        queryClient,
        ignoreCache: definition.ignoreCache ?? false,
        staleTime,
        forceRefresh: state?.data !== undefined || (state?.errorUpdatedAt ?? 0) > 0,
        onDataUpdatedAt: (updatedAt) => {
          freshUntil = Math.min(freshUntil, updatedAt + staleTime);
        },
        onPartialFailure: () => {
          freshUntil = 0;
        },
      });
      assertAnalyticsTransportScope(signal, scope.mrRouterEnv);
      const entry = queryClient.getQueryCache().find({ queryKey, exact: true });
      if (entry) {
        gatewayFreshUntil.set(entry, freshUntil);
        // Only structured failures with an exposed retry block automatic fetching.
        // Optional enrichment failures remain stale and recover on the next fetch.
        if (hasPartialErrors?.(data)) {
          incompleteResults.add(entry);
        } else {
          incompleteResults.delete(entry);
        }
      }
      return { input, data };
    },
    enabled: (entry) =>
      enabled && (retryOnMount || entry.state.error === null) && !incompleteResults.has(entry),
    subscribed: enabled,
    staleTime: definition.ignoreCache
      ? 0
      : (entry) => {
          const deadline = gatewayFreshUntil.get(entry);
          return deadline === undefined
            ? staleTime
            : Math.max(0, deadline - entry.state.dataUpdatedAt);
        },
    gcTime: AnalyticsQueryGcTime,
    retry: (failureCount, cause) =>
      !isAnalyticsAbortError(cause) && shouldRetryCoreAnalyticsQuery(failureCount, cause),
    retryDelay: getAnalyticsQueryRetryDelay,
    placeholderData: undefined,
    refetchOnWindowFocus: false,
    refetchOnReconnect: (entry) =>
      entry.state.error === null && entry.state.data !== undefined && !incompleteResults.has(entry),
    // A failed refresh can still have fresh data. Retry it on mount just like a failed first load.
    refetchOnMount: (entry) => (retryOnMount && entry.state.error !== null ? 'always' : true),
    retryOnMount,
  });
  const [tracked, setTracked] = useState(() => ({
    enabled,
    tracking: initialQueryAttemptTracking(queryKeyHash, enabled && query.isFetching),
  }));
  const adopted =
    tracked.enabled === enabled
      ? tracked.tracking
      : { ...tracked.tracking, fetched: false, wasFetching: false };
  const tracking =
    tracked.tracking.queryHash === queryKeyHash && tracked.enabled === enabled
      ? tracked.tracking
      : trackQueryAttempt(adopted, queryKeyHash, enabled && query.isFetching);
  if (tracking !== tracked.tracking || tracked.enabled !== enabled) {
    setTracked({ enabled, tracking });
  }

  useLayoutEffect(() => {
    if (!enabled) {
      return undefined;
    }
    return queryClient.getQueryCache().subscribe((event) => {
      // Pausing and continuing an in-flight request belong to the same attempt.
      if (
        event.type !== 'updated' ||
        event.query.queryHash !== queryKeyHash ||
        (event.action.type !== 'fetch' &&
          event.action.type !== 'continue' &&
          event.action.type !== 'success' &&
          event.action.type !== 'error' &&
          event.action.type !== 'setState')
      ) {
        return;
      }
      const fetching = event.query.state.fetchStatus === 'fetching';
      setTracked((previous) => {
        if (!previous.enabled || previous.tracking.queryHash !== queryKeyHash) {
          return previous;
        }
        const next = trackQueryAttempt(previous.tracking, queryKeyHash, fetching);
        return next === previous.tracking ? previous : { ...previous, tracking: next };
      });
      if (event.action.type === 'error' && shouldReportError(event.action.error)) {
        reportAnalyticsQueryFailure(event.action.error, event);
      }
    });
  }, [enabled, queryClient, queryKeyHash, shouldReportError]);

  const { refetch } = query;
  const refresh = useCallback(async (): Promise<void> => {
    if (enabled) {
      await refetch({ cancelRefetch: false });
    }
  }, [enabled, refetch]);
  const data = enabled ? query.data : undefined;
  const error = useMemo(
    () =>
      enabled &&
      query.error !== null &&
      !isAnalyticsAbortError(query.error) &&
      !isRAQIV2LoadingException(query.error)
        ? toCoreAnalyticsQueryError(query.error)
        : undefined,
    [enabled, query.error],
  );
  const metadata = {
    requestVersion: tracking.version,
    isRefreshing: enabled && query.isFetching && data !== undefined,
    queryIdentity,
    source: tracking.fetched
      ? ('network' as const)
      : data === undefined
        ? null
        : ('cache' as const),
    refresh,
    refreshError: data === undefined ? undefined : error,
  };
  if (data !== undefined) {
    return { ...metadata, status: 'success', data: data.data, error: null };
  }
  if (error !== undefined) {
    return { ...metadata, status: 'error', data: null, error };
  }
  return { ...metadata, status: 'pending', data: null, error: null };
};

const useAnalyticsQuery = <Input, Data>(
  options: UseAnalyticsQueryOptions<Input, Data>,
): AnalyticsQueryResult<Data> => useAnalyticsQueryCore(options);
export default useAnalyticsQuery;
