import { useMemo } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useAnalyticsHost } from '../core/host/AnalyticsHostProvider';
import { useAnalyticsGatewayClient } from '../core/host/useAnalyticsGatewayClient';
import { coreChartQueryPolicy, RaqiV2QueryKeyRoot } from '../core/query/queryPolicy';
import { getQuerySourceId } from '../core/query/querySourceId';
import { determineLatestAvailableTime } from '../core/query/responseTransforms';
import type { MetricMetadata } from '../core/types/metadata';
import type { AnalyticsChartResource } from '../core/types/protocol';

export function useSduiMetricAvailability(
  metrics: readonly MetricMetadata[],
  resource: AnalyticsChartResource,
) {
  const host = useAnalyticsHost();
  const client = useAnalyticsGatewayClient();
  const apiMetrics = useMemo(
    () => [...new Set(metrics.map((m) => m.apiMapping.defaultMetric))].sort(),
    [metrics],
  );
  const eligible = Boolean(client && apiMetrics.length && !resource.isLoading && resource.id > 0);
  const { data, isPending } = useQuery({
    ...coreChartQueryPolicy,
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      'metric-availability',
      host.queryScopeKey,
      getQuerySourceId(client),
      apiMetrics,
    ],
    queryFn: client
      ? ({ signal }) => client.getMetricMetadata({ metrics: [...apiMetrics] }, signal)
      : skipToken,
    select: determineLatestAvailableTime,
    // A previous scope's placeholder is not a bound for this metric set or principal.
    placeholderData: undefined,
    throwOnError: false,
    enabled: eligible,
    subscribed: eligible,
  });
  return { latest: eligible ? data : undefined, isPending: eligible && isPending };
}
