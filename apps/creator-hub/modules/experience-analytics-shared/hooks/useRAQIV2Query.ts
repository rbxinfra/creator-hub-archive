import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryCacheNotifyEvent, UseQueryResult } from '@tanstack/react-query';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import { isRAQIV2LoadingException } from '../utils/RAQIV2InternalException';
import { getRAQIV2QueryOptions } from './raqiV2QueryOptions';
import reportAnalyticsRequestError from './reportAnalyticsRequestError';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';

// Each cache event is shared by all observers and can be released after notification.
const reportedErrorEvents = new WeakSet<QueryCacheNotifyEvent>();

export type RAQIV2QueryResult = UseQueryResult<RAQIV2QueryResponses> & {
  /** Identity of the query cache entry this result observes. */
  queryHash: string;
  /** Whether the query is enabled and its resource is ready to fetch. */
  isActive: boolean;
  resolvedOptions: MakeRAQIV2RequestOptions;
};

const useRAQIV2Query = (
  request: RAQIV2UIQueryRequest,
  options?: MakeRAQIV2RequestOptions,
  { enabled = true, ignoreCache = false }: { enabled?: boolean; ignoreCache?: boolean } = {},
): RAQIV2QueryResult => {
  // Query options add bounded sub-request sharing around this transport per fetch.
  const { client } = useRAQIV2Client(true);
  const queryClient = useQueryClient();
  const isActive = enabled && request.resource.isLoading !== true;
  const scope = useRAQIV2ExecutionScope(isActive);
  const queryDefinition = useMemo(
    () =>
      getRAQIV2QueryOptions({
        request,
        client,
        queryClient,
        options,
        enabled,
        scope,
        ignoreCache,
      }),
    [client, enabled, ignoreCache, options, queryClient, request, scope],
  );
  const queryOptions = queryClient.defaultQueryOptions(queryDefinition.options);
  // A disabled observer still prevents TanStack from cancelling a shared request.
  // Inactive paths must detach, rather than only suppress their own fetch.
  const query = useQuery({ ...queryOptions, subscribed: isActive });
  const { queryHash } = queryOptions;

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }
    const queryCache = queryClient.getQueryCache();

    return queryCache.subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.query.queryHash === queryHash &&
        event.action.type === 'error' &&
        !reportedErrorEvents.has(event) &&
        !isAnalyticsAbortError(event.action.error) &&
        !isRAQIV2LoadingException(event.action.error)
      ) {
        reportedErrorEvents.add(event);
        reportAnalyticsRequestError(event.action.error);
      }
    });
  }, [isActive, queryClient, queryHash]);

  return {
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- preserve the complete TanStack Query observer result
    ...query,
    queryHash,
    isActive,
    resolvedOptions: queryDefinition.resolvedOptions,
  };
};

export default useRAQIV2Query;
