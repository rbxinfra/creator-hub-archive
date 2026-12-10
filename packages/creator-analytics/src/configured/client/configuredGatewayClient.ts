import type { RAQIClientOptions } from '@rbx/analytics-query-gateway-helpers';
import type { AnalyticsQueryGatewayAPIApi } from '@rbx/client-analytics-query-gateway/v1';
import {
  DimensionToMetricToNamespaceMap,
  type RAQIV2Dimension,
  type RAQIV2MetricGranularity,
  type TRAQIV2APIMetric,
} from '@rbx/creator-hub-analytics-config';
import {
  createAnalyticsQueryGatewayClient,
  type AnalyticsQueryGatewayClientWrapper,
  type DimensionNamespaceResolver,
} from '../../core/client/gatewayClient';
import { resolveNamespacedDimensionsForMetrics } from '../../core/client/resolveNamespacedDimensions';

export const getConfiguredNamespacedDimensionsForMetrics: DimensionNamespaceResolver<
  RAQIV2Dimension,
  TRAQIV2APIMetric
> = (dimension, metrics) =>
  resolveNamespacedDimensionsForMetrics(
    dimension,
    DimensionToMetricToNamespaceMap[dimension],
    metrics,
  );

export const createConfiguredQueryGatewayClient = ({
  api,
  options,
}: {
  api: AnalyticsQueryGatewayAPIApi;
  options?: RAQIClientOptions;
}): AnalyticsQueryGatewayClientWrapper<
  TRAQIV2APIMetric,
  RAQIV2Dimension,
  RAQIV2MetricGranularity
> => {
  const client = createAnalyticsQueryGatewayClient({ api, options });
  return {
    ...client,
    getDimensionValues: (request, signal) =>
      client.getDimensionValues(
        {
          ...request,
          namespacesByMetric:
            request.namespacesByMetric ?? DimensionToMetricToNamespaceMap[request.dimension],
        },
        signal,
      ),
  };
};
