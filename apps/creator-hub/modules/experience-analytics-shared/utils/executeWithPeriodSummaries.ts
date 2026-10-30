import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { AnalyticsQueryGatewayClientWrapper } from '@modules/clients/analytics/analyticsQueryGateway';
import type { RAQIV2CombinedUIQueryRequestWithoutMetric } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';
import getComparisonRange, { type ComparisonRangeSpec } from './getComparisonRange';

export type PeriodSummaryPlan = {
  request: RAQIV2CombinedUIQueryRequestWithoutMetric;
  metric: TRAQIV2APIMetric;
  comparison?: ComparisonRangeSpec;
};

const fetchPeriodSummaries = async (
  { request, metric, comparison }: PeriodSummaryPlan,
  client: Pick<AnalyticsQueryGatewayClientWrapper, 'getPeriodSummary'>,
  onPartialFailure?: () => void,
): Promise<Pick<RAQIV2QueryResponses, 'periodSummary' | 'comparisonPeriodSummary'>> => {
  const { timeSpec, ...requestBase } = request;
  const summaryRequest = {
    ...requestBase,
    breakdown: undefined,
    metric,
    granularity: RAQIV2MetricGranularity.None,
    startTime: timeSpec.startTime,
    endTime: timeSpec.endTime,
  };
  const comparisonRange = comparison
    ? getComparisonRange(
        timeSpec,
        comparison.granularity,
        comparison.relativeOffset,
        comparison.customStartDate,
      )
    : undefined;
  // Summary failures are optional enrichment failures, never chart failures.
  const fetchSummary = async (query: typeof summaryRequest) => {
    try {
      return await client.getPeriodSummary?.(query);
    } catch {
      onPartialFailure?.();
      return null;
    }
  };
  const [periodSummary, comparisonPeriodSummary] = await Promise.all([
    fetchSummary(summaryRequest),
    comparisonRange
      ? fetchSummary({
          ...summaryRequest,
          startTime: comparisonRange.comparisonStartDate,
          endTime: comparisonRange.comparisonEndDate,
        })
      : Promise.resolve(undefined),
  ]);
  return { periodSummary, comparisonPeriodSummary };
};

/** Starts optional summary reads independently of chart execution and enriches every result. */
export const executeWithPeriodSummaries = async ({
  plan,
  client,
  execute,
  onPartialFailure,
}: {
  plan?: PeriodSummaryPlan;
  client: Pick<AnalyticsQueryGatewayClientWrapper, 'getPeriodSummary'>;
  execute: () => Promise<RAQIV2QueryResponses>;
  onPartialFailure?: () => void;
}): Promise<RAQIV2QueryResponses> => {
  const summaries = plan
    ? fetchPeriodSummaries(plan, client, onPartialFailure)
    : Promise.resolve(undefined);
  const [responses, periodSummaries] = await Promise.all([execute(), summaries]);
  return periodSummaries ? { ...responses, ...periodSummaries } : responses;
};
