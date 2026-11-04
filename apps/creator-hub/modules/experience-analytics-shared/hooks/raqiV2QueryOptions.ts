import { queryOptions } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCachedAnalyticsQueryGatewayClient } from '../context/AnalyticsQueryGatewayProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import isComparisonWithinRetention from '../utils/isComparisonWithinRetention';
import type { RAQIV2CombinedAPIClientWrapper } from '../utils/makeRAQIV2Request';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import stripFetchComparisonForBreakdown from '../utils/stripFetchComparisonForBreakdown';
import { validateRAQIV2Request } from '../utils/validateRAQIV2Request';
import { assertRAQIV2TransportScope, withRAQIV2Transport } from '../utils/withRAQIV2Transport';
import {
  AnalyticsQueryGcTime,
  AnalyticsQueryStaleTime,
  getAnalyticsQueryRetryDelay,
  shouldRetryAnalyticsQuery,
} from './analyticsQueryPolicy';
import type { RAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';

export const RaqiV2QueryKeyRoot = ['analytics', 'raqi', 2] as const;

// Keyed by the cache entry, so observer churn does not renew reused gateway data.
// Removed entries can be collected along with their deadlines.
const gatewayFreshUntil = new WeakMap<object, number>();

export type SemanticRAQIV2QueryRequest = Pick<
  RAQIV2UIQueryRequest,
  'metric' | 'timeSpec' | 'metricVariant' | 'granularity' | 'breakdown' | 'filter' | 'limit'
> & {
  resource: Pick<RAQIV2UIQueryRequest['resource'], 'id' | 'type'>;
};

export const getSemanticRAQIV2QueryRequest = (
  request: RAQIV2UIQueryRequest,
): SemanticRAQIV2QueryRequest => ({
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
          left < right ? -1 : left > right ? 1 : 0,
        ),
      }),
  ...(request.filter === undefined ? {} : { filter: request.filter }),
  ...(request.limit === undefined ? {} : { limit: request.limit }),
});

export const getExecutionRAQIV2QueryRequest = (
  request: RAQIV2UIQueryRequest,
): SemanticRAQIV2QueryRequest => ({
  ...getSemanticRAQIV2QueryRequest(request),
  ...(request.breakdown === undefined ? {} : { breakdown: request.breakdown }),
});

export const resolveRAQIV2RequestOptions = (
  request: SemanticRAQIV2QueryRequest,
  options: MakeRAQIV2RequestOptions | undefined,
): MakeRAQIV2RequestOptions => {
  const callerOptions = stripFetchComparisonForBreakdown(request, options) ?? {};
  const resolvedOptions: MakeRAQIV2RequestOptions = {
    ...callerOptions,
    enableAceVariantFanout: options?.enableAceVariantFanout ?? true,
  };

  if (
    !resolvedOptions.fetchComparison ||
    isComparisonWithinRetention(request.metric, request.timeSpec, resolvedOptions.fetchComparison)
  ) {
    return resolvedOptions;
  }

  return { ...resolvedOptions, fetchComparison: undefined };
};

type GetRAQIV2QueryOptionsParameters = {
  request: RAQIV2UIQueryRequest;
  client: RAQIV2CombinedAPIClientWrapper;
  queryClient: QueryClient;
  options: MakeRAQIV2RequestOptions | undefined;
  enabled: boolean;
  scope: RAQIV2ExecutionScope;
  ignoreCache?: boolean;
};

export const getRAQIV2QueryOptions = ({
  request,
  client,
  queryClient,
  options,
  enabled,
  scope,
  ignoreCache = false,
}: GetRAQIV2QueryOptionsParameters) => {
  const semanticRequest = getSemanticRAQIV2QueryRequest(request);
  const resolvedOptions = resolveRAQIV2RequestOptions(semanticRequest, options);
  const isActive = enabled && request.resource.isLoading !== true;
  const queryKey = [...RaqiV2QueryKeyRoot, scope, semanticRequest, resolvedOptions] as const;

  return {
    isActive,
    resolvedOptions,
    options: queryOptions<RAQIV2QueryResponses>({
      queryKey,
      queryFn: async ({ signal }): Promise<RAQIV2QueryResponses> => {
        const executionRequest = getExecutionRAQIV2QueryRequest(request);
        const validationErrors = validateRAQIV2Request(executionRequest);
        if (validationErrors.length > 0) {
          throw validationErrors[0];
        }
        // Different chart options can compose the same gateway calls. Share those
        // calls for five minutes, including with the legacy path. An existing
        // whole-request result being refetched must reload its sub-requests too.
        const state = queryClient.getQueryState(queryKey);
        let freshUntil = Infinity;
        const requestClient = ignoreCache
          ? client
          : {
              ...client,
              platformGatewayRAQIClient: createCachedAnalyticsQueryGatewayClient(
                client.platformGatewayRAQIClient,
                queryClient,
                {
                  staleTime: AnalyticsQueryStaleTime,
                  getScope: () => scope,
                  // Shared legacy readers rely on the gateway's default collection time.
                  // The one-hour retention below belongs only to the composed result.
                  forceRefresh: state?.data !== undefined || (state?.errorUpdatedAt ?? 0) > 0,
                  onDataUpdatedAt: (updatedAt) => {
                    freshUntil = Math.min(freshUntil, updatedAt + AnalyticsQueryStaleTime);
                  },
                },
              ),
            };
        const data = await makeRAQIV2Request(
          executionRequest,
          withRAQIV2Transport(requestClient, signal, scope.mrRouterEnv),
          resolvedOptions,
          {
            onPartialFailure: () => {
              // Composition can suppress optional errors, including DAG execution errors.
              // Display the usable data, but don't reuse an incomplete result as fresh.
              freshUntil = 0;
            },
          },
        );
        // Optional fallbacks must not turn a cancelled execution into cached success.
        assertRAQIV2TransportScope(signal, scope.mrRouterEnv);
        const cacheEntry = queryClient.getQueryCache().find({ queryKey, exact: true });
        if (cacheEntry) {
          gatewayFreshUntil.set(
            cacheEntry,
            Math.min(freshUntil, Date.now() + AnalyticsQueryStaleTime),
          );
        }
        return data;
      },
      enabled: isActive,
      // A new composed key must not grant old sub-request data another five minutes.
      staleTime: ignoreCache
        ? 0
        : (query) => {
            const freshUntil = gatewayFreshUntil.get(query);
            return freshUntil === undefined
              ? AnalyticsQueryStaleTime
              : Math.max(0, freshUntil - query.state.dataUpdatedAt);
          },
      refetchOnMount: ignoreCache ? 'always' : true,
      gcTime: AnalyticsQueryGcTime,
      retry: shouldRetryAnalyticsQuery,
      retryDelay: getAnalyticsQueryRetryDelay,
      // Same-key refresh retains data while isFetching is true. A new intent starts
      // pending without presenting the previous resource/filter/route's values.
      placeholderData: undefined,
      refetchOnWindowFocus: false,
    }),
  };
};
