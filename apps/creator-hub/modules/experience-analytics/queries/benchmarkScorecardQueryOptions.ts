import { queryOptions } from '@tanstack/react-query';
import type { UniverseAnalyticsInsightsClient } from '@modules/clients/analytics/universeAnalyticsInsights';

type BenchmarkScorecardRequest = Parameters<
  UniverseAnalyticsInsightsClient['getUniverseBenchmarkScorecard']
>[0];

export const getBenchmarkScorecardQueryKey = (request: BenchmarkScorecardRequest) =>
  ['getUniverseBenchmarkScorecard', request] as const;

export function benchmarkScorecardQueryOptions(
  request: BenchmarkScorecardRequest,
  client: Pick<UniverseAnalyticsInsightsClient, 'getUniverseBenchmarkScorecard'>,
) {
  const params = { ...request };
  return queryOptions({
    queryKey: getBenchmarkScorecardQueryKey(params),
    queryFn: () => client.getUniverseBenchmarkScorecard(params),
  });
}
