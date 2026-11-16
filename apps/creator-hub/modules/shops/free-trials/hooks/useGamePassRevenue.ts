import { useMemo } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
  RAQIV2ProductType,
} from '@rbx/creator-hub-analytics-config';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import parseProductKeyBreakdownValue from '@modules/experience-monetization/utils/parseProductKeyBreakdownValue';
import getManagedPricingAnalyticsTimeSpec from '@modules/managed-pricing/overview/getManagedPricingAnalyticsTimeSpec';

// Matches the game passes analytics table, which covers every pass of nearly all universes
const GAME_PASS_REVENUE_LIMIT = 500;

type UseGamePassRevenueParams = {
  universeId: number;
  /** How far back from now to aggregate revenue. Defaults to 30 days. */
  aggregationDurationMs?: number;
  /** Defaults to true */
  enabled?: boolean;
};

/**
 * Fetches the aggregated revenue of a universe's game passes.
 * @returns A map of game pass ID to revenue. Passes without revenue in the window are omitted.
 */
export function useGamePassRevenue({
  universeId,
  aggregationDurationMs,
  enabled = true,
}: UseGamePassRevenueParams) {
  const timeSpec = useMemo(
    () => getManagedPricingAnalyticsTimeSpec(aggregationDurationMs),
    [aggregationDurationMs],
  );

  const request: RAQIV2UIQueryRequest = useMemo(
    () => ({
      resource: { type: RAQIV2ChartResourceType.Universe, id: universeId },
      metric: RAQIV2Metric.ItemMonetizationRevenue,
      granularity: RAQIV2MetricGranularity.None,
      breakdown: [RAQIV2Dimension.ProductKey],
      filter: [{ dimension: RAQIV2Dimension.ProductType, values: [RAQIV2ProductType.GamePass] }],
      limit: GAME_PASS_REVENUE_LIMIT,
      timeSpec,
    }),
    [universeId, timeSpec],
  );

  const { data, isDataLoading, isResponseFailed } = useRAQIV2Request(
    request,
    undefined,
    false,
    enabled,
  );

  const revenueByGamePassId = useMemo(() => {
    const revenues = new Map<number, number>();
    data?.response?.values?.forEach((metricValue) => {
      const parsed = parseProductKeyBreakdownValue(metricValue.breakdownValue ?? []);
      // Queried with no granularity, so all revenue is aggregated into a single data point
      const revenue = metricValue.dataPoints?.[0]?.value;
      if (parsed?.subtype === 'gamepass' && typeof revenue === 'number' && !Number.isNaN(revenue)) {
        revenues.set(parsed.itemId, revenue);
      }
    });
    return revenues;
  }, [data]);

  return {
    data: revenueByGamePassId,
    isLoading: isDataLoading,
    isError: isResponseFailed,
  };
}
