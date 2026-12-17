import { useCallback, useEffect, useMemo } from 'react';
import type { QueryClient, QueryFunctionContext } from '@tanstack/react-query';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import { StatusCodes } from '@rbx/core';
import { getResponseFromError } from '@modules/clients/utils';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import type { ValidExperimentVariantsResults } from '../../api/validExperimentationTypes';
import { useCreatorExperimentationClient } from '../../CreatorExperimentationClientProvider';

// Use a shorter interval in test environment for faster tests.
// react-query ignores a refetchInterval of 0, so tests use the smallest polling interval instead.
const interval = process.env.NODE_ENV === 'test' ? 1 : 2000; // 2 seconds in production
const maxAttempts = 20;
const queryKeyPrefix = 'experiment-variants-results';

type PolledExperimentVariantsResults = {
  experimentResults: ValidExperimentVariantsResults | undefined;
  pendingStreak: number;
};

class MaxPollingAttemptsError extends Error {
  constructor() {
    super('Error: reached out max number of attempts');
    this.name = 'MaxPollingAttemptsError';
  }
}

const getExperimentVariantsResultsQueryKey = (
  experimentId: string,
  universeId: number,
  resultsSource: ExperimentResultsSource,
) => [queryKeyPrefix, experimentId, universeId, resultsSource];

export const refreshExperimentVariantsResults = ({
  experimentId,
  universeId,
  queryClient,
}: {
  experimentId: string;
  universeId: number;
  queryClient: QueryClient;
}) => {
  void queryClient.invalidateQueries({
    queryKey: [queryKeyPrefix, experimentId, universeId],
  });
};

const useExperimentVariantsResultsFromSource = ({
  experimentId,
  resultsSource,
  disabled = false,
}: {
  experimentId: string;
  resultsSource: ExperimentResultsSource;
  disabled?: boolean;
}) => {
  const { id: universeId, isLoading: isUniverseLoading } = useUniverseResource();
  const client = useCreatorExperimentationClient();
  const queryClient = useQueryClient();

  const fetchExperimentVariantsResults = useCallback(
    async ({ signal }: QueryFunctionContext) => {
      const response = await client.v1UniversesUniverseIdExperimentExperimentIdResultsGet({
        universeId,
        experimentId,
        resultsSource,
      });
      // The validated client cannot abort the transport; discard abandoned query responses.
      throwIfAborted(signal);

      if (response.done) {
        if (response.isError) {
          // oxlint-disable-next-line typescript/only-throw-error
          throw response.error;
        }

        return { experimentResults: response.experimentResults, pendingStreak: 0 };
      }

      // Share the unfinished-response count across observers and retain completed results while
      // refreshing. A completed or failed window resets the budget for the next refresh.
      const queryKey = getExperimentVariantsResultsQueryKey(
        experimentId,
        universeId,
        resultsSource,
      );
      const previous = queryClient.getQueryState<PolledExperimentVariantsResults>(queryKey);
      const previousStreak =
        previous?.status === 'success' ? (previous.data?.pendingStreak ?? 0) : 0;
      const pendingStreak = previousStreak + 1;
      if (pendingStreak >= maxAttempts) {
        throw new MaxPollingAttemptsError();
      }

      return {
        experimentResults: previous?.data?.experimentResults,
        pendingStreak,
      } satisfies PolledExperimentVariantsResults;
    },
    [client, queryClient, universeId, experimentId, resultsSource],
  );

  const retry = useCallback((failureCount: number, error: Error) => {
    // The results are simply not ready yet, so nothing about repeating the request would help.
    if (error instanceof MaxPollingAttemptsError) {
      return false;
    }

    return failureCount < 3 && getResponseFromError(error)?.status !== StatusCodes.FORBIDDEN;
  }, []);

  const { data, isPending, fetchStatus, error } = useQuery({
    queryKey: getExperimentVariantsResultsQueryKey(experimentId, universeId, resultsSource),
    queryFn: fetchExperimentVariantsResults,
    enabled: !disabled && !isUniverseLoading,
    retry,
    // One request per query attempt: the query polls itself while the results are unfinished,
    // instead of the query function looping until it either succeeds or exhausts its attempts.
    refetchIntervalInBackground: true,
    refetchInterval: ({ state }) =>
      state.status === 'success' && (state.data?.pendingStreak ?? 0) > 0 ? interval : false,
  });

  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        const queryKey: unknown = event.query.queryKey;
        if (
          event.type === 'observerRemoved' &&
          Array.isArray(queryKey) &&
          queryKey[0] === queryKeyPrefix &&
          event.query.getObserversCount() === 0
        ) {
          // A later visit gets a fresh shared budget without discarding completed results.
          queryClient.setQueryData<PolledExperimentVariantsResults>(queryKey, (previous) =>
            previous && previous.pendingStreak > 0 ? { ...previous, pendingStreak: 0 } : undefined,
          );
        }
      }),
    [queryClient],
  );

  const experimentVariantsResults = data?.experimentResults;
  const isPolling = error === null && (data?.pendingStreak ?? 0) > 0;
  const isAwaitingFirstResults =
    experimentVariantsResults === undefined && (fetchStatus !== 'idle' || isPolling);

  return useMemo(
    () => ({
      experimentVariantsResults,
      resultsSource,
      isLoading: isPending || isAwaitingFirstResults,
      // True during any request, including a refresh or poll that keeps the cached results shown,
      // and between polls of unfinished results, while the query waits to ask again.
      isFetching: fetchStatus === 'fetching' || isPolling,
      error,
    }),
    [
      experimentVariantsResults,
      resultsSource,
      isPending,
      isAwaitingFirstResults,
      fetchStatus,
      isPolling,
      error,
    ],
  );
};

/**
 * Get ExperimentVariantResults
 * @param resultsSource - Primary ResultsSource to fetch results from
 * @param fallbackResultsSource - Secondary ResultsSource to fetech from.
 *        Invoked when cached primary results are empty, including during a failed refresh.
 */
const useExperimentVariantsResults = ({
  experimentId,
  resultsSource = ExperimentResultsSource.Batch,
  fallbackResultsSource,
  disabled = false,
}: {
  experimentId: string;
  resultsSource?: ExperimentResultsSource;
  fallbackResultsSource?: ExperimentResultsSource;
  disabled?: boolean;
}) => {
  const primary = useExperimentVariantsResultsFromSource({
    experimentId,
    resultsSource,
    disabled,
  });

  const shouldUseFallback =
    fallbackResultsSource !== undefined &&
    fallbackResultsSource !== resultsSource &&
    !primary.isLoading &&
    primary.experimentVariantsResults?.variantResults.size === 0;

  const fallback = useExperimentVariantsResultsFromSource({
    experimentId,
    resultsSource: fallbackResultsSource ?? resultsSource,
    disabled: disabled || !shouldUseFallback,
  });

  return useMemo(
    () => ({
      experimentVariantsResults:
        shouldUseFallback && fallback.experimentVariantsResults
          ? fallback.experimentVariantsResults
          : primary.experimentVariantsResults,
      resultsSource:
        shouldUseFallback && fallback.experimentVariantsResults
          ? fallback.resultsSource
          : primary.resultsSource,
      isLoading: primary.isLoading || (shouldUseFallback && fallback.isLoading),
      isFetching: primary.isFetching || (shouldUseFallback && fallback.isFetching),
      error: primary.error,
    }),
    [fallback, primary, shouldUseFallback],
  );
};

export default useExperimentVariantsResults;
