import {
  QueryObserver,
  type QueryClient,
  type QueryFunctionContext,
  type QueryKey,
} from '@tanstack/react-query';
import { throwIfAborted, withAnalyticsAbort } from '@rbx/analytics-query-gateway-helpers';
import { assertAnalyticsTransportScope } from './assertAnalyticsTransportScope';
import { clearForbiddenQueryData } from './clearForbiddenQueryData';

type SharedAnalyticsQueryOptions = {
  mrRouterEnv: string;
  signal?: AbortSignal;
  staleTime: number;
  gcTime?: number;
  forceRefresh: boolean;
  onDataUpdatedAt?: (updatedAt: number) => void;
};

/** Share the underlying request while each caller keeps its own cancellation signal. */
export const fetchSharedAnalyticsQuery = async <T>(
  client: QueryClient,
  queryKey: QueryKey,
  makeRequest: (signal: AbortSignal) => Promise<T>,
  {
    mrRouterEnv,
    signal,
    staleTime,
    gcTime,
    forceRefresh,
    onDataUpdatedAt,
  }: SharedAnalyticsQueryOptions,
): Promise<T> => {
  throwIfAborted(signal);
  const cacheOptions = {
    staleTime: forceRefresh ? 0 : staleTime,
    ...(gcTime === undefined ? {} : { gcTime }),
    // The query path owns retries. Keep the legacy client's existing defaults.
    ...(staleTime === Infinity ? {} : { retry: false as const }),
  };
  const options = {
    queryKey,
    queryFn: async (context: QueryFunctionContext) => {
      const { signal: sharedSignal } = context;
      clearForbiddenQueryData(context);
      assertAnalyticsTransportScope(sharedSignal, mrRouterEnv);
      const data = await withAnalyticsAbort(() => makeRequest(sharedSignal), sharedSignal);
      assertAnalyticsTransportScope(sharedSignal, mrRouterEnv);
      return data;
    },
    ...cacheOptions,
  };
  // Each caller owns a subscription, including legacy callers without a signal.
  // The shared query owns transport; only its last caller can cancel it.
  // Keep fetching explicit so a subscription cannot trigger a second refresh.
  const observer = new QueryObserver(client, { ...options, enabled: false });
  const detach = observer.subscribe(() => {});
  signal?.addEventListener('abort', detach, { once: true });
  try {
    const data = await withAnalyticsAbort(() => client.fetchQuery(options), signal);
    const state = client.getQueryState(queryKey);
    if (state) {
      onDataUpdatedAt?.(state.dataUpdatedAt);
    }
    return data;
  } finally {
    signal?.removeEventListener('abort', detach);
    detach();
  }
};
