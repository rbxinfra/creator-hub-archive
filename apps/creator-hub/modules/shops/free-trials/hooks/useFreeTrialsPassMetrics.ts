import { useMemo } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import parseProductKeyBreakdownValue from '@modules/experience-monetization/utils/parseProductKeyBreakdownValue';
import type { FreeTrialPassMetricState, FreeTrialPassMetrics } from '../types';

// Matches the game passes analytics table, which covers every pass of nearly all universes
const METRIC_ROW_LIMIT = 500;

type UseFreeTrialsPassMetricsParams = {
  universeId: number;
  /** Requests are skipped when false. */
  enabled: boolean;
};

/**
 * Fetches one metric of every game pass in a universe at once. Breaking the metric down by
 * product key returns a row per product with data, so no pass IDs are needed up front.
 */
function usePassMetric(
  universeId: number,
  metric: RAQIV2Metric,
  enabled: boolean,
): FreeTrialPassMetricState {
  const { startDate, endDate, rangeType } = useAnalyticsCurrentDateRangeBundle();

  const request: RAQIV2UIQueryRequest = useMemo(
    () => ({
      resource: { type: RAQIV2ChartResourceType.Universe, id: universeId },
      metric,
      granularity: RAQIV2MetricGranularity.None,
      breakdown: [RAQIV2Dimension.ProductKey],
      limit: METRIC_ROW_LIMIT,
      timeSpec: { startTime: startDate, endTime: endDate, rangeType },
    }),
    [universeId, metric, startDate, endDate, rangeType],
  );

  const { data, isDataLoading, isResponseFailed } = useRAQIV2Request(
    request,
    undefined,
    false,
    enabled,
  );

  const valueByGamePassId = useMemo(() => {
    const values = new Map<number, number>();
    data?.response?.values?.forEach((metricValue) => {
      const parsed = parseProductKeyBreakdownValue(metricValue.breakdownValue ?? []);
      // Queried with no granularity, so the range is aggregated into a single data point
      const value = metricValue.dataPoints?.[0]?.value;
      if (parsed?.subtype === 'gamepass' && typeof value === 'number' && !Number.isNaN(value)) {
        values.set(parsed.itemId, value);
      }
    });
    return values;
  }, [data]);

  return useMemo(
    () => ({ data: valueByGamePassId, isLoading: isDataLoading, isError: isResponseFailed }),
    [valueByGamePassId, isDataLoading, isResponseFailed],
  );
}

/**
 * Free trial metrics of a universe's game passes over the date range selected in the
 * surrounding analytics provider.
 */
export function useFreeTrialsPassMetrics({
  universeId,
  enabled,
}: UseFreeTrialsPassMetricsParams): FreeTrialPassMetrics {
  const creatorRevenue = usePassMetric(universeId, RAQIV2Metric.FreeTrialsCreatorRevenue, enabled);
  const redemptions = usePassMetric(universeId, RAQIV2Metric.FreeTrialsRedemptions, enabled);
  const conversionRate = usePassMetric(universeId, RAQIV2Metric.FreeTrialsConversionRate, enabled);
  const purchaseRate = usePassMetric(universeId, RAQIV2Metric.FreeTrialsPurchaseRate, enabled);

  // Stable identity keeps memoized table rows from re-rendering on unrelated updates
  return useMemo(
    () => ({ creatorRevenue, redemptions, conversionRate, purchaseRate }),
    [creatorRevenue, redemptions, conversionRate, purchaseRate],
  );
}
