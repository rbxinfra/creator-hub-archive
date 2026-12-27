'use memo';

import { useCallback, useMemo, useRef } from 'react';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import makeRAQIV2Request, { type MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import { maybeThrowRAQIV2InternalException } from '../utils/RAQIV2InternalException';
import { resolveRAQIV2RequestOptions } from '../utils/resolveRAQIV2RequestOptions';
import { validateRAQIV2Request } from '../utils/validateRAQIV2Request';
import { withRAQIV2Transport } from '../utils/withRAQIV2Transport';
import useApiRequest from './useApiRequest';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';

/** Legacy request path for callers that select the rollout path themselves. */
const useRAQIV2RequestLegacy = (
  request: RAQIV2UIQueryRequest,
  makeRAQIV2RequestOptions?: MakeRAQIV2RequestOptions,
  ignoreCache = false,
  shouldFetch = true,
) => {
  const { clearCache, createClientCacheTracking } = useRAQIV2Client(ignoreCache);
  const scope = useRAQIV2ExecutionScope(shouldFetch);
  const clientCacheStatus = useRef<ClientCacheStatus | undefined>(undefined);

  const resolvedOptions = useMemo(
    () => resolveRAQIV2RequestOptions(request, makeRAQIV2RequestOptions),
    [makeRAQIV2RequestOptions, request],
  );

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
    requestPath: 'legacy' as const,
    requestIdentity: makeRaqiRequest,
    resolvedOptions,
  };
};

export default useRAQIV2RequestLegacy;
