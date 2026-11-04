'use memo';

import type { FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import { QueryObserver, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { throwIfAborted, withAnalyticsAbort } from '@rbx/analytics-query-gateway-helpers';
import { useRobloxAuthentication } from '@rbx/auth';
import type { AnalyticsQueryGatewayAPIApi } from '@rbx/client-analytics-query-gateway/v1';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';
import { RAQIV2WithPollingDefaults } from '@modules/clients/analytics';
import type {
  AnalyticsQueryGatewayAPIQueryRequest,
  AnalyticsQueryGatewayClientWrapper,
  AnalyticsQueryGatewayExecuteDagRequest,
  AnalyticsQueryGatewayGetDimensionValuesRequest,
  AnalyticsQueryGatewayGetMetricMetadataRequest,
  AnalyticsQueryGatewayGetStatusConfigRequest,
  AnalyticsQueryGatewayValidateDagRequest,
} from '@modules/clients/analytics/analyticsQueryGateway';
import { makeAnalyticsQueryGatewayClient } from '@modules/clients/analytics/analyticsQueryGateway';
import type { RAQIV2ExecutionScope } from '../hooks/useRAQIV2ExecutionScope';
import { assertRAQIV2TransportScope } from '../utils/withRAQIV2Transport';

export const AnalyticsQueryGatewayContext = React.createContext<{
  uncached: AnalyticsQueryGatewayClientWrapper;
  cached: AnalyticsQueryGatewayClientWrapper;
  clearCache: () => void;
  createCacheTrackedClient?: () => CacheTrackedAnalyticsQueryGatewayClient;
} | null>(null);

export type ClientCacheStatus = 'hit' | 'miss' | 'mixed' | 'disabled';

type CacheTrackedAnalyticsQueryGatewayClient = {
  client: AnalyticsQueryGatewayClientWrapper;
  getClientCacheStatus: () => ClientCacheStatus | undefined;
};

const getCacheStatus = (
  cacheAccesses: Array<Exclude<ClientCacheStatus, 'mixed' | 'disabled'>>,
): Exclude<ClientCacheStatus, 'disabled'> | undefined => {
  if (cacheAccesses.length === 0) {
    return undefined;
  }
  if (cacheAccesses.every((status) => status === 'miss')) {
    return 'miss';
  }
  if (cacheAccesses.every((status) => status === 'hit')) {
    return 'hit';
  }
  return 'mixed';
};

export const useCachedAnalyticsQueryGateway = (): {
  client: AnalyticsQueryGatewayClientWrapper;
  clearCache: () => void;
  createCacheTrackedClient?: () => CacheTrackedAnalyticsQueryGatewayClient;
} => {
  const context = React.useContext(AnalyticsQueryGatewayContext);
  if (!context) {
    throw new Error(
      'useCachedAnalyticsQueryGateway must be used within a CachedAnalyticsQueryGatewayProvider',
    );
  }
  const { cached: client, clearCache, createCacheTrackedClient } = context;
  return useMemo(
    () => ({
      client,
      clearCache,
      ...(createCacheTrackedClient === undefined ? {} : { createCacheTrackedClient }),
    }),
    [client, clearCache, createCacheTrackedClient],
  );
};

export const useUncachedAnalyticsQueryGateway = () => {
  const context = React.useContext(AnalyticsQueryGatewayContext);
  if (!context) {
    throw new Error(
      'useUncachedAnalyticsQueryGateway must be used within a CachedAnalyticsQueryGatewayProvider',
    );
  }
  const { uncached } = context;
  return uncached;
};

type QueryFilter = NonNullable<AnalyticsQueryGatewayAPIQueryRequest['filter']>[number];

const compareStringArrays = (left: readonly string[], right: readonly string[]): number => {
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    const comparison = left[index].localeCompare(right[index]);
    if (comparison !== 0) {
      return comparison;
    }
  }
  return left.length - right.length;
};

const compareQueryFilters = (left: QueryFilter, right: QueryFilter): number => {
  const dimensionComparison = left.dimension.localeCompare(right.dimension);
  if (dimensionComparison !== 0) {
    return dimensionComparison;
  }
  const operationComparison = (left.operation ?? '').localeCompare(right.operation ?? '');
  return operationComparison !== 0
    ? operationComparison
    : compareStringArrays(left.values, right.values);
};

const getQueryKey = (request: AnalyticsQueryGatewayAPIQueryRequest) => {
  const {
    resource: unstableResource,
    metric,
    startTime,
    endTime,
    granularity,
    breakdown: unstableBreakdown,
    filter: unstableFilter,
    limit,
    ...remainder
  } = request;
  /**
   * NOTE(gperkins@20240819): remainder should be of type {}
   * If it is not, add the new field(s) to the array passed to JSON.stringify
   */
  if (Object.keys(remainder).length > 0) {
    throw new Error(
      `Uncached keys in analytics-query-gateway request: ${Object.keys(remainder).join(', ')}`,
    );
  }
  return JSON.stringify([
    [unstableResource.type, unstableResource.id],
    metric,
    startTime,
    endTime,
    granularity,
    [...(unstableBreakdown ?? [])].sort(),
    [...(unstableFilter ?? [])]
      .map((filter) => ({
        ...filter,
        values: [...filter.values].sort(),
      }))
      .sort(compareQueryFilters),
    limit,
  ]);
};

const getDimensionValuesQueryKey = (request: AnalyticsQueryGatewayGetDimensionValuesRequest) => {
  const { resource, dimension, startTime, endTime, metrics, filter, granularity, ...remainder } =
    request;
  if (Object.keys(remainder).length > 0) {
    throw new Error(
      `Uncached keys in analytics-query-gateway dimension request: ${Object.keys(remainder).join(', ')}`,
    );
  }
  return JSON.stringify([
    resource.type,
    resource.id,
    dimension,
    startTime,
    endTime,
    filter
      ?.map((entry) => ({
        ...entry,
        values: [...entry.values].sort(),
      }))
      .sort(compareQueryFilters),
    granularity,
    metrics.sort(),
  ]);
};

const getMetricMetadataQueryKey = (request: AnalyticsQueryGatewayGetMetricMetadataRequest) => {
  const { metrics } = request;
  return JSON.stringify(metrics.sort());
};

const getDefaultScope = (): RAQIV2ExecutionScope => ({
  userId: null,
  environment: process.env.targetEnvironment,
  buildTarget: process.env.buildTarget,
  mrRouterEnv: getMrRouterEnvName(),
});

const getScopedGatewayKey = (
  operation: string,
  requestKey: string | number | undefined,
  scope: RAQIV2ExecutionScope,
  queryKeyRoot: readonly string[] = ['analytics-query-gateway'],
) => [...queryKeyRoot, scope, operation, requestKey];

/** Shares gateway calls independently of the composed chart request's options. */
export const createCachedAnalyticsQueryGatewayClient = (
  uncached: AnalyticsQueryGatewayClientWrapper,
  tanstackCache: QueryClient,
  {
    staleTime = Infinity,
    gcTime,
    forceRefresh = false,
    onDataUpdatedAt,
    getScope = getDefaultScope,
    queryKeyRoot,
  }: {
    staleTime?: number;
    gcTime?: number;
    forceRefresh?: boolean;
    onDataUpdatedAt?: (updatedAt: number) => void;
    getScope?: () => RAQIV2ExecutionScope;
    queryKeyRoot?: readonly string[];
  } = {},
): AnalyticsQueryGatewayClientWrapper => {
  // A refresh reloads only keys this request uses; other charts keep their data.
  const cacheOptions = {
    staleTime: forceRefresh ? 0 : staleTime,
    ...(gcTime === undefined ? {} : { gcTime }),
    // The query path owns retries. Keep the legacy client's existing defaults.
    ...(staleTime === Infinity ? {} : { retry: false as const }),
  };
  const fetchCached = async <T,>(
    operation: string,
    requestKey: string | number | undefined,
    makeRequest: (signal: AbortSignal) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> => {
    throwIfAborted(signal);
    const scope = getScope();
    const queryKey = getScopedGatewayKey(operation, requestKey, scope, queryKeyRoot);
    const options = {
      queryKey,
      queryFn: async ({ signal: sharedSignal }: { signal: AbortSignal }) => {
        assertRAQIV2TransportScope(sharedSignal, scope.mrRouterEnv);
        const data = await withAnalyticsAbort(() => makeRequest(sharedSignal), sharedSignal);
        assertRAQIV2TransportScope(sharedSignal, scope.mrRouterEnv);
        return data;
      },
      ...cacheOptions,
    };
    // Each caller owns a subscription, including legacy callers without a signal.
    // The shared query owns transport; only its last caller can cancel it.
    // Keep fetching explicit so a subscription cannot trigger a second refresh.
    const observer = new QueryObserver(tanstackCache, { ...options, enabled: false });
    const detach = observer.subscribe(() => {});
    signal?.addEventListener('abort', detach, { once: true });
    try {
      const data = await withAnalyticsAbort(() => tanstackCache.fetchQuery(options), signal);
      const state = tanstackCache.getQueryState(queryKey);
      if (state) {
        onDataUpdatedAt?.(state.dataUpdatedAt);
      }
      return data;
    } finally {
      signal?.removeEventListener('abort', detach);
      detach();
    }
  };
  const query = async (
    queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
    signal?: AbortSignal,
  ) => {
    return fetchCached(
      'query',
      getQueryKey(queryRequest),
      (sharedSignal) => uncached.query(queryRequest, sharedSignal),
      signal,
    );
  };
  const getDimensionValues = async (
    request: AnalyticsQueryGatewayGetDimensionValuesRequest,
    signal?: AbortSignal,
  ) => {
    return fetchCached(
      'getDimension',
      getDimensionValuesQueryKey(request),
      (sharedSignal) => uncached.getDimensionValues(request, sharedSignal),
      signal,
    );
  };
  const getPeriodSummary = async (
    request: AnalyticsQueryGatewayAPIQueryRequest,
    signal?: AbortSignal,
  ) => {
    const result = await fetchCached(
      'periodSummary',
      getQueryKey(request),
      async (sharedSignal) => (await uncached.getPeriodSummary?.(request, sharedSignal)) ?? null,
      signal,
    );
    return result ?? undefined;
  };
  const getMetricMetadata = async (
    request: AnalyticsQueryGatewayGetMetricMetadataRequest,
    signal?: AbortSignal,
  ) => {
    return fetchCached(
      'getMetricMetadata',
      getMetricMetadataQueryKey(request),
      (sharedSignal) => uncached.getMetricMetadata(request, sharedSignal),
      signal,
    );
  };
  const getStatusConfig = async (
    request: AnalyticsQueryGatewayGetStatusConfigRequest,
    signal?: AbortSignal,
  ) => {
    return fetchCached(
      'getStatusConfig',
      request.universeId,
      (sharedSignal) => uncached.getStatusConfig(request, sharedSignal),
      signal,
    );
  };
  const executeDag = async (
    request: AnalyticsQueryGatewayExecuteDagRequest,
    signal?: AbortSignal,
  ) => {
    return uncached.executeDag(request, signal);
  };
  const validateDag = async (
    request: AnalyticsQueryGatewayValidateDagRequest,
    signal?: AbortSignal,
  ) => {
    return uncached.validateDag(request, signal);
  };
  return {
    query,
    getPeriodSummary,
    getDimensionValues,
    getMetricMetadata,
    getStatusConfig,
    executeDag,
    validateDag,
  };
};

const AnalyticsQueryGatewayProvider: FC<
  React.PropsWithChildren<{ api?: AnalyticsQueryGatewayAPIApi }>
> = ({ children, api }) => {
  // NOTE(gperkins@20240822): Memoize here instead of using module-level symbol,
  // so that tests can mock the makeAnalyticsQueryGatewayClient function.
  const uncached = useMemo(
    () => makeAnalyticsQueryGatewayClient(RAQIV2WithPollingDefaults, api),
    [api],
  );

  const tanstackCache = useQueryClient();
  const { user } = useRobloxAuthentication();
  const userId = user?.id ?? null;
  // Read the route at invocation time without starting a timer for legacy readers.
  const getScope = useCallback(() => ({ ...getDefaultScope(), userId }), [userId]);
  const cached = useMemo(
    () => createCachedAnalyticsQueryGatewayClient(uncached, tanstackCache, { getScope }),
    [getScope, tanstackCache, uncached],
  );

  const createCacheTrackedClient = useCallback((): CacheTrackedAnalyticsQueryGatewayClient => {
    const cacheAccesses: Array<Exclude<ClientCacheStatus, 'mixed' | 'disabled'>> = [];
    const recordCacheAccess = (operation: string, requestKey: string | number | undefined) => {
      const queryKey = getScopedGatewayKey(operation, requestKey, getScope());
      cacheAccesses.push(tanstackCache.getQueryData(queryKey) === undefined ? 'miss' : 'hit');
    };
    const recordUncachedAccess = () => cacheAccesses.push('miss');

    const client: AnalyticsQueryGatewayClientWrapper = {
      query: (request, signal) => {
        recordCacheAccess('query', getQueryKey(request));
        return cached.query(request, signal);
      },
      getPeriodSummary: (request, signal) => {
        recordCacheAccess('periodSummary', getQueryKey(request));
        return cached.getPeriodSummary?.(request, signal) ?? Promise.resolve(undefined);
      },
      getDimensionValues: (request, signal) => {
        recordCacheAccess('getDimension', getDimensionValuesQueryKey(request));
        return cached.getDimensionValues(request, signal);
      },
      getMetricMetadata: (request, signal) => {
        recordCacheAccess('getMetricMetadata', getMetricMetadataQueryKey(request));
        return cached.getMetricMetadata(request, signal);
      },
      getStatusConfig: (request, signal) => {
        recordCacheAccess('getStatusConfig', request.universeId);
        return cached.getStatusConfig(request, signal);
      },
      executeDag: (request, signal) => {
        recordUncachedAccess();
        return cached.executeDag(request, signal);
      },
      validateDag: (request, signal) => {
        recordUncachedAccess();
        return cached.validateDag(request, signal);
      },
    };

    return {
      client,
      getClientCacheStatus: () => getCacheStatus(cacheAccesses),
    };
  }, [cached, getScope, tanstackCache]);

  const clearCache = useCallback(() => {
    /**
     * NOTE(gperkins@20240819): We clear all of the values from the cache
     * for the analytics-query-gateway key. This causes everything to hard reset
     * into loading state and refetch.
     *
     * If we used invalidateQueries we would keep the existing data until
     * it has been successfully refetched. But this would mean we would show
     * stale data instead of the loading spinner, which would feel unresponsive
     * unless we introduce a "reloading" state for when there is stale data that
     * is currently being refetched. Of course, a that point we would presumably
     * also want to invalidate specific queries instead of resetting our whole cache.
     *
     * See also https://stackoverflow.com/a/76089491
     */
    void tanstackCache.resetQueries({
      queryKey: ['analytics-query-gateway'],
    });
  }, [tanstackCache]);

  const result = useMemo(
    () => ({ cached, uncached, clearCache, createCacheTrackedClient }),
    [cached, clearCache, createCacheTrackedClient, uncached],
  );
  return (
    <AnalyticsQueryGatewayContext.Provider value={result}>
      {children}
    </AnalyticsQueryGatewayContext.Provider>
  );
};
export default AnalyticsQueryGatewayProvider;
