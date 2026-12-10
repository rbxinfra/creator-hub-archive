import type { Dimension as AnalyticsQueryGatewayAPIDimension } from '@rbx/client-analytics-query-gateway/v1';
import type { DimensionNamespaceMapping } from '../types/metadata';

export const resolveNamespacedDimensionsForMetrics = (
  dimension: string,
  mapping: DimensionNamespaceMapping | undefined,
  metrics: readonly string[],
): AnalyticsQueryGatewayAPIDimension[] => {
  if (!mapping) {
    throw new Error(`No namespacesByMetric for dimension '${dimension}'`);
  }
  const { defaultNamespace, overrides } = mapping;
  const namespaces = new Set<string>();
  for (const metric of metrics) {
    const override = overrides && Object.hasOwn(overrides, metric) ? overrides[metric] : undefined;
    const namespace = override ?? defaultNamespace;
    if (typeof namespace !== 'string' || namespace.trim() === '') {
      throw new Error(`Missing namespace for dimension '${dimension}' and metric '${metric}'`);
    }
    namespaces.add(namespace.trim());
  }
  return Array.from(namespaces, (namespace) => ({ namespace, name: dimension }));
};
