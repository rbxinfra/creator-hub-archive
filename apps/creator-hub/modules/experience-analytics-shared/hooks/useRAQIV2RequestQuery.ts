'use memo';

import { useCallback, useLayoutEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getQueryClientCacheStatus,
  initialQueryAttemptTracking,
  isAnalyticsAbortError,
  trackQueryAttempt,
  type CoreQueryAttemptTracking,
} from '@rbx/creator-analytics/core';
import { getResponseFromError } from '@modules/clients/utils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import useRAQIV2Query from './useRAQIV2Query';
import type { RAQIV2RequestResult } from './useRAQIV2Request';

export type RAQIV2QueryAttemptTracking = CoreQueryAttemptTracking;

export const initialRAQIV2QueryAttemptTracking = initialQueryAttemptTracking;

export const trackRAQIV2QueryAttempt = trackQueryAttempt;

export const getRAQIV2QueryClientCacheStatus = (params: {
  ignoreCache: boolean;
  fetched: boolean;
  hasData: boolean;
}): ClientCacheStatus | undefined => getQueryClientCacheStatus(params);

/**
 * Implements the `useRAQIV2Request` contract with TanStack Query for fetching and caching.
 * The frontend cache status describes whole-result reuse in TanStack Query. Gateway sub-requests
 * can also be shared across different chart options, with bounded freshness and refresh bypass.
 */
const useRAQIV2RequestQuery = (
  request: RAQIV2UIQueryRequest,
  makeRAQIV2RequestOptions?: MakeRAQIV2RequestOptions,
  ignoreCache = false,
  shouldFetch = true,
): RAQIV2RequestResult => {
  const query = useRAQIV2Query(request, makeRAQIV2RequestOptions, {
    enabled: shouldFetch,
    ignoreCache,
  });
  const queryClient = useQueryClient();
  const { isActive, queryHash } = query;

  const [trackedState, setTrackedState] = useState(() => ({
    isActive,
    tracking: initialRAQIV2QueryAttemptTracking(queryHash, isActive && query.isFetching),
  }));
  const { tracking } = trackedState;
  // Adopt a new key during render, but observe same-key attempts directly from cache events:
  // TanStack batches observer notifications and can finish a fetch before React sees isFetching.
  // Cache status belongs to this active subscription; an earlier fetch before detachment
  // must not turn a warm-cache activation into a miss. Keep the monotonic request version.
  const adoptedTracking =
    trackedState.isActive === isActive
      ? tracking
      : { ...tracking, fetched: false, wasFetching: false };
  const nextTracking =
    tracking.queryHash === queryHash && trackedState.isActive === isActive
      ? tracking
      : trackRAQIV2QueryAttempt(adoptedTracking, queryHash, isActive && query.isFetching);
  if (nextTracking !== tracking || trackedState.isActive !== isActive) {
    setTrackedState({ isActive, tracking: nextTracking });
  }

  useLayoutEffect(() => {
    if (!isActive) {
      return undefined;
    }
    // Subscribe before useQuery's passive subscription starts the initial fetch.
    return queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type !== 'updated' ||
        event.query.queryHash !== queryHash ||
        (event.action.type !== 'fetch' &&
          event.action.type !== 'continue' &&
          event.action.type !== 'success' &&
          event.action.type !== 'error' &&
          event.action.type !== 'setState')
      ) {
        return;
      }
      // Capture the state now; the query can settle before React runs the queued updater.
      const isFetching = event.query.state.fetchStatus === 'fetching';
      setTrackedState((previous) => {
        if (!previous.isActive || previous.tracking.queryHash !== queryHash) {
          return previous;
        }
        const next = trackRAQIV2QueryAttempt(previous.tracking, queryHash, isFetching);
        return next === previous.tracking ? previous : { ...previous, tracking: next };
      });
    });
  }, [isActive, queryClient, queryHash]);

  const clientCacheStatus = getRAQIV2QueryClientCacheStatus({
    ignoreCache,
    fetched: nextTracking.fetched,
    hasData: query.data !== undefined,
  });
  const getClientCacheStatus = useCallback(() => clientCacheStatus, [clientCacheStatus]);

  const { refetch } = query;
  const refresh = useCallback(() => {
    if (isActive) {
      void refetch();
    }
  }, [isActive, refetch]);

  const { error } = query;
  // Transport AbortErrors can be recorded as query errors rather than TanStack cancellation.
  // Stay loading without old-scope values until a replacement or refresh succeeds.
  const isCancelled = isAnalyticsAbortError(error);

  return {
    data: isCancelled ? null : (query.data ?? null),
    isDataLoading: isCancelled || query.isPending || query.isFetching,
    isResponseFailed: query.isError && !isCancelled,
    isUserForbidden:
      query.isError &&
      !isCancelled &&
      getResponseFromError(error)?.status === HttpStatusCodes.FORBIDDEN,
    error: isCancelled ? null : error,
    refresh,
    getClientCacheStatus,
    requestPath: 'query',
    requestIdentity: query.queryHash,
    requestVersion: nextTracking.version,
    resolvedOptions: query.resolvedOptions,
  };
};

export default useRAQIV2RequestQuery;
