import type { QueryFunctionContext } from '@tanstack/react-query';
import { toCoreAnalyticsQueryError } from '@rbx/creator-analytics/core';

/** Watch only refreshes with a value to discard, including refetches without mounted observers. */
export const clearForbiddenQueryData = ({ client, queryKey }: QueryFunctionContext): void => {
  const cache = client.getQueryCache();
  const { queryHash } = client.defaultQueryOptions({ queryKey });
  const query = cache.get(queryHash);
  // Network retries share the first attempt's listener until the refresh settles.
  if (query?.state.data === undefined || query.state.fetchFailureCount > 0) {
    return;
  }

  // Wait for a terminal error. Clearing inside the request lets cancellation restore
  // TanStack's pre-refresh snapshot, including the value we just discarded.
  const unsubscribe = cache.subscribe((event) => {
    if (event.query !== query) {
      return;
    }
    if (event.type === 'removed') {
      unsubscribe();
      return;
    }
    if (event.type !== 'updated' || query.state.fetchStatus !== 'idle') {
      return;
    }
    unsubscribe();
    if (
      event.action.type === 'error' &&
      toCoreAnalyticsQueryError(event.action.error).kind === 'forbidden'
    ) {
      // setQueryData(undefined) is a no-op. Preserve the error, observers and retry policy.
      query.setState({ data: undefined, dataUpdatedAt: 0 });
    }
  });
};
