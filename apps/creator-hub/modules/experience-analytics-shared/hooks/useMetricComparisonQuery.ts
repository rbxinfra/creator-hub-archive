import { useCallback, useMemo, useRef } from 'react';
import type { TRAQIV2UIMetric } from '@rbx/creator-analytics/configured';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { GenericRAQIV2MultiMetricChartProps } from '../types/GenericRAQIV2ChartProps';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import { isLoadingRAQIV2Prerequisites } from '../utils/RAQIV2InternalException';
import type { AnalyticsQueryExecutionContext } from './analyticsQueryTypes';
import { makeAnalyticsDomainRequest } from './makeAnalyticsDomainRequest';
import settleMappedAnalyticsRequests from './settleMappedAnalyticsRequests';
import singleToMappedRequest from './singleToMappedRequest';
import useAnalyticsDomainRequestPath from './useAnalyticsDomainRequestPath';
import useMappedAnalyticsQuery from './useMappedAnalyticsQuery';
import useMappedApiRequest from './useMappedApiRequest';
const MetricComparisonQueryKeyRoot = ['analytics', 'metric-comparison', 1] as const;
const getMetricRequest = (
  {
    resource,
    metricSpec,
    timeSpec,
    granularity,
  }: Pick<
    GenericRAQIV2MultiMetricChartProps['spec'],
    'resource' | 'metricSpec' | 'timeSpec' | 'granularity'
  >,
  metric: TRAQIV2UIMetric,
) => {
  const current = metricSpec.find((item) => item.metric === metric);
  if (!current || isLoadingRAQIV2Prerequisites(resource)) {
    return null;
  }
  return { resource, timeSpec, granularity, metric: current.metric, filter: current.filter };
};
const useMetricComparisonQuery = (
  spec: GenericRAQIV2MultiMetricChartProps['spec'],
  ignoreCache?: boolean,
) => {
  const { resource, timeSpec, granularity, metricSpec } = spec;
  const { isEligible } = useAnalyticsRequestEligibility();
  const path = useAnalyticsDomainRequestPath();
  const { client, createClientCacheTracking } = useRAQIV2Client(path === 'query' || !!ignoreCache);
  const metrics = useMemo(() => metricSpec.map(({ metric }) => metric), [metricSpec]);
  const input = useMemo(
    () => ({
      resource,
      timeSpec,
      granularity,
      metricSpec: [...metricSpec].sort((left, right) =>
        left.metric < right.metric ? -1 : left.metric > right.metric ? 1 : 0,
      ),
    }),
    [resource, timeSpec, granularity, metricSpec],
  );
  const cacheStatuses = useRef(new Map<TRAQIV2UIMetric, ClientCacheStatus>());
  const legacyRequest = useMemo(() => {
    const requestMetrics = singleToMappedRequest(async (metric: TRAQIV2UIMetric) => {
      const request = getMetricRequest({ resource, timeSpec, granularity, metricSpec }, metric);
      if (!request) {
        return null;
      }
      const tracking = createClientCacheTracking();
      try {
        return await makeRAQIV2Request(request, tracking.client);
      } finally {
        const status = tracking.getClientCacheStatus();
        if (status) {
          cacheStatuses.current.set(metric, status);
        }
      }
    });
    return (ids: TRAQIV2UIMetric[]) => {
      cacheStatuses.current.clear();
      return requestMetrics(ids);
    };
  }, [resource, timeSpec, granularity, metricSpec, createClientCacheTracking]);
  const legacy = useMappedApiRequest(metrics, legacyRequest, isEligible && path === 'legacy', true);
  const getLegacyCacheStatus = useCallback((): ClientCacheStatus | undefined => {
    const statuses = metrics.map((metric) => cacheStatuses.current.get(metric));
    if (statuses.includes(undefined)) {
      return undefined;
    }
    return statuses.every((status) => status === statuses[0]) ? statuses[0] : 'mixed';
  }, [metrics]);
  const execute = useCallback(
    async (
      queryInput: typeof input,
      requestedMetrics: readonly TRAQIV2UIMetric[],
      context: AnalyticsQueryExecutionContext,
    ) =>
      settleMappedAnalyticsRequests(
        requestedMetrics,
        async (metric): Promise<RAQIV2QueryResponses | null> => {
          const request = getMetricRequest(queryInput, metric);
          return request ? makeAnalyticsDomainRequest(request, client, undefined, context) : null;
        },
        context,
      ),
    [client],
  );
  const definition = useMemo(
    () => ({ keyRoot: MetricComparisonQueryKeyRoot, ignoreCache, execute }),
    [execute, ignoreCache],
  );
  const query = useMappedAnalyticsQuery({
    definition,
    input,
    ids: metrics,
    enabled: path === 'query' && isEligible && !isLoadingRAQIV2Prerequisites(resource),
  });
  return { path, query, legacy, getLegacyCacheStatus };
};
export default useMetricComparisonQuery;
