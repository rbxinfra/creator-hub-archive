import { useCallback, useMemo } from 'react';
import { alignToUTCMidnight } from '@modules/charts-generic/utils/datePickerUtilities';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import type { AnalyticsQueryExecutionContext } from '@modules/experience-analytics-shared/hooks/analyticsQueryTypes';
import { makeAnalyticsDomainRequest } from '@modules/experience-analytics-shared/hooks/makeAnalyticsDomainRequest';
import settleMappedAnalyticsRequests from '@modules/experience-analytics-shared/hooks/settleMappedAnalyticsRequests';
import useMappedAnalyticsQuery from '@modules/experience-analytics-shared/hooks/useMappedAnalyticsQuery';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import {
  getWatchlistMetricSpecs,
  getWatchlistMetricsRange,
  WatchlistExperienceTileMetricsOrder,
  type WatchlistExperienceTileMetricKeys,
  type WatchlistMetricsQueryInput,
} from './WatchlistExperienceTileMetrics';
const WatchlistMetricsQueryKeyRoot = ['analytics', 'watchlist-metrics', 1] as const;

const useWatchlistMetricsQuery = (universeId: number, requestTime: Date) => {
  const { isEligible } = useAnalyticsRequestEligibility();
  const { client } = useRAQIV2Client(true);
  const input = useMemo(() => {
    // Align before subtracting days so local daylight-saving changes cannot shift the start.
    return { universeId, ...getWatchlistMetricsRange(alignToUTCMidnight(requestTime)) };
  }, [universeId, requestTime]);

  const specByKey = useMemo(() => getWatchlistMetricSpecs(input), [input]);

  const execute = useCallback(
    async (
      queryInput: WatchlistMetricsQueryInput,
      ids: readonly WatchlistExperienceTileMetricKeys[],
      context: AnalyticsQueryExecutionContext,
    ) => {
      const requestSpecs = getWatchlistMetricSpecs(queryInput);
      return settleMappedAnalyticsRequests(
        ids,
        async (key): Promise<RAQIV2QueryResponses | null> => {
          return makeAnalyticsDomainRequest(
            requestSpecs[key],
            client,
            {
              fetchTotalSeries: true,
            },
            context,
          );
        },
        context,
      );
    },
    [client],
  );
  const definition = useMemo(() => ({ keyRoot: WatchlistMetricsQueryKeyRoot, execute }), [execute]);
  const metricsQuery = useMappedAnalyticsQuery({
    definition,
    input,
    ids: WatchlistExperienceTileMetricsOrder,
    enabled: isEligible,
  });
  return { metricsQuery, specByKey };
};
export default useWatchlistMetricsQuery;
