import { executeWithPeriodSummaries as coreExecuteWithPeriodSummaries } from '@rbx/creator-analytics/core';
import { RAQIV2MetricGranularity, type TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { AnalyticsQueryGatewayClientWrapper } from '@modules/clients/analytics/analyticsQueryGateway';
import type { RAQIV2CombinedUIQueryRequestWithoutMetric } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';
import type { ComparisonRangeSpec } from './getComparisonRange';

export type PeriodSummaryPlan = {
  request: RAQIV2CombinedUIQueryRequestWithoutMetric;
  metric: TRAQIV2APIMetric;
  comparison?: ComparisonRangeSpec;
};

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
}): Promise<RAQIV2QueryResponses> =>
  coreExecuteWithPeriodSummaries({
    plan,
    client,
    noneGranularity: RAQIV2MetricGranularity.None,
    execute,
    onPartialFailure,
  });
