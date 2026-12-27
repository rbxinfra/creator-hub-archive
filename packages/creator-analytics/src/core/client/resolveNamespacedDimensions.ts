import type { Dimension as AnalyticsQueryGatewayAPIDimension } from '@rbx/client-analytics-query-gateway/v1';
import type { DimensionNamespaceMapping } from '../types/metadata';

// The query key and the wire request must agree, even when a chart is not ready yet.
export const planNamespacedDimensionsForMetrics = (
  dimension: string,
  mapping: DimensionNamespaceMapping | undefined,
  metrics: readonly string[],
): { dimensions: AnalyticsQueryGatewayAPIDimension[] } | { error: string } => {
  if (!mapping) {
    return { error: `No namespacesByMetric for dimension '${dimension}'` };
  }
  const { defaultNamespace, overrides } = mapping;
  const namespaces = new Set<string>();
  for (const metric of metrics) {
    const override = overrides && Object.hasOwn(overrides, metric) ? overrides[metric] : undefined;
    const namespace = override ?? defaultNamespace;
    if (typeof namespace !== 'string' || namespace.trim() === '') {
      return { error: `Missing namespace for dimension '${dimension}' and metric '${metric}'` };
    }
    namespaces.add(namespace.trim());
  }
  return { dimensions: Array.from(namespaces, (namespace) => ({ namespace, name: dimension })) };
};

export const resolveNamespacedDimensionsForMetrics = (
  dimension: string,
  mapping: DimensionNamespaceMapping | undefined,
  metrics: readonly string[],
): AnalyticsQueryGatewayAPIDimension[] => {
  const plan = planNamespacedDimensionsForMetrics(dimension, mapping, metrics);
  if ('error' in plan) {
    throw new Error(plan.error);
  }
  return plan.dimensions;
};
