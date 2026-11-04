'use memo';

import { useCallback, useMemo, useRef } from 'react';
import { useFlag } from '@rbx/flags';
import { isRaqiv2RequestQueryEnabled } from '@generated/flags/creatorAnalytics';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import isComparisonWithinRetention from '../utils/isComparisonWithinRetention';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import { maybeThrowRAQIV2InternalException } from '../utils/RAQIV2InternalException';
import stripFetchComparisonForBreakdown from '../utils/stripFetchComparisonForBreakdown';
import { validateRAQIV2Request } from '../utils/validateRAQIV2Request';
import { withRAQIV2Transport } from '../utils/withRAQIV2Transport';
import useApiRequest from './useApiRequest';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';
import useRAQIV2RequestQuery from './useRAQIV2RequestQuery';

export type RAQIV2RequestPath = 'query' | 'legacy';

/** Public request contract, independent of the implementation selected by the flag. */
export type RAQIV2RequestResult = {
  data: RAQIV2QueryResponses | null;
  isDataLoading: boolean;
  isResponseFailed: boolean;
  isUserForbidden: boolean;
  error?: Error | null;
  refresh: () => void;
  getClientCacheStatus: () => ClientCacheStatus | undefined;
  /** Cache-status source; absent until initial flag evaluation selects a path. */
  requestPath?: RAQIV2RequestPath;
  /** Identity and version distinguish replacement requests from same-key refetches. */
  requestIdentity?: object | string;
  requestVersion?: number;
  resolvedOptions?: MakeRAQIV2RequestOptions;
};

const useRAQIV2RequestLegacy = (
  request: RAQIV2UIQueryRequest,
  makeRAQIV2RequestOptions: MakeRAQIV2RequestOptions | undefined,
  ignoreCache: boolean,
  shouldFetch: boolean,
): RAQIV2RequestResult => {
  const { clearCache, createClientCacheTracking } = useRAQIV2Client(ignoreCache);
  const scope = useRAQIV2ExecutionScope(shouldFetch);
  const clientCacheStatus = useRef<ClientCacheStatus | undefined>(undefined);

  const resolvedOptions = useMemo((): MakeRAQIV2RequestOptions => {
    const callerOptions = stripFetchComparisonForBreakdown(request, makeRAQIV2RequestOptions) ?? {};
    const effectiveOptions: MakeRAQIV2RequestOptions = {
      ...callerOptions,
      enableAceVariantFanout: makeRAQIV2RequestOptions?.enableAceVariantFanout ?? true,
    };

    if (!effectiveOptions.fetchComparison) {
      return effectiveOptions;
    }

    const withinRetention = isComparisonWithinRetention(
      request.metric,
      request.timeSpec,
      effectiveOptions.fetchComparison,
    );

    if (withinRetention) {
      return effectiveOptions;
    }

    return {
      ...effectiveOptions,
      fetchComparison: undefined,
    };
  }, [makeRAQIV2RequestOptions, request]);

  const makeRaqiRequest = useCallback(async () => {
    clientCacheStatus.current = undefined;
    const cacheTracking = createClientCacheTracking();
    const validationError = validateRAQIV2Request(request);
    if (validationError.length > 0) {
      throw validationError[0];
    }
    maybeThrowRAQIV2InternalException(request.resource, 'useRAQIV2Request');
    try {
      const scopedClient = withRAQIV2Transport(
        cacheTracking.client,
        new AbortController().signal,
        scope.mrRouterEnv,
      );
      const result = await makeRAQIV2Request(request, scopedClient, resolvedOptions);
      clientCacheStatus.current = cacheTracking.getClientCacheStatus();
      return result;
    } catch (error) {
      clientCacheStatus.current = cacheTracking.getClientCacheStatus();
      throw error;
    }
  }, [createClientCacheTracking, resolvedOptions, request, scope]);

  const response = useApiRequest(makeRaqiRequest, {
    enabled: shouldFetch,
    refetchShouldSetLoading: true,
    keepLoadingOnAbort: true,
    invalidateCache: ignoreCache ? clearCache : undefined,
    trackRequestVersion: true,
  });
  const getClientCacheStatus = useCallback(() => clientCacheStatus.current, []);

  return {
    ...response,
    getClientCacheStatus,
    requestPath: 'legacy',
    requestIdentity: makeRaqiRequest,
    resolvedOptions,
  };
};

// NOTE(shumingxu, 02/22/2024): This is the ideal entry point for RAQI V2 requests as this handles
// processing utils and cache handling for consumers.
const useRAQIV2Request = (
  request: RAQIV2UIQueryRequest,
  makeRAQIV2RequestOptions?: MakeRAQIV2RequestOptions,
  ignoreCache = false,
  shouldFetch = true,
): RAQIV2RequestResult => {
  // Wait for initial flag evaluation before fetching so a late result cannot switch paths and
  // duplicate a request that has already started.
  const { ready: isFlagReady, value: isQueryEnabled } = useFlag(isRaqiv2RequestQueryEnabled);
  const shouldUseQueryPath = isFlagReady && isQueryEnabled;
  const shouldUseLegacyPath = isFlagReady && !shouldUseQueryPath;

  // Call both hooks in a fixed order; once the flag is ready, enable only the selected path.
  const legacyResult = useRAQIV2RequestLegacy(
    request,
    makeRAQIV2RequestOptions,
    ignoreCache,
    shouldFetch && shouldUseLegacyPath,
  );
  const queryResult = useRAQIV2RequestQuery(
    request,
    makeRAQIV2RequestOptions,
    ignoreCache,
    shouldFetch && shouldUseQueryPath,
  );

  if (!isFlagReady) {
    // No request is active yet, so don't expose the disabled legacy hook's identity to telemetry.
    return {
      ...legacyResult,
      requestIdentity: undefined,
      requestVersion: undefined,
      requestPath: undefined,
    };
  }

  return shouldUseQueryPath ? queryResult : legacyResult;
};

export default useRAQIV2Request;
