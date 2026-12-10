import type { DagGraph } from '@rbx/client-analytics-query-gateway/v1';
import { AnalyticsChartResourceType, AnalyticsReservedDimensionValues } from '../types/protocol';

const RESERVED_SENTINELS: ReadonlySet<string> = new Set(
  Object.values(AnalyticsReservedDimensionValues),
);

export const isReservedDimensionSentinel = (
  value: string,
): value is AnalyticsReservedDimensionValues => RESERVED_SENTINELS.has(value);

/**
 * Reserved values mark response rows with no real dimension value. They are
 * display-only: Druid returns a 500 if they are sent back as filters. Strip
 * them at the gateway boundary so table drilldowns, chips and URL state are all covered.
 *
 * A missing `values` (allowed on SDK DAG filters) is as invalid as an empty
 * array; return null to drop the whole filter. Otherwise preserve the exact
 * filter reference if nothing changed, or return a copy with the real values.
 */
export const sanitizeFilterValuesForBackend = <T extends { values?: readonly string[] }>(
  filter: T,
): T | null => {
  const values = filter.values ?? [];
  const cleanValues = values.filter((value) => !isReservedDimensionSentinel(value));
  if (cleanValues.length === 0) {
    return null;
  }
  if (cleanValues.length === values.length && filter.values !== undefined) {
    return filter;
  }
  return { ...filter, values: cleanValues };
};

export const sanitizeFilterListForBackend = <T extends { values?: readonly string[] }>(
  filters: readonly T[] | undefined,
): T[] | undefined => {
  if (!filters) {
    return filters;
  }
  const result: T[] = [];
  for (const filter of filters) {
    const cleaned = sanitizeFilterValuesForBackend(filter);
    if (cleaned !== null) {
      result.push(cleaned);
    }
  }
  return result;
};

/**
 * Execute and validate DAG requests carry filters on individual query nodes,
 * outside the ordinary request-level sanitizer. Preserve clean node and request
 * references so identity-based memoization is unaffected.
 */
export const sanitizeDagRequest = <T extends { graph?: DagGraph }>(request: T): T => {
  const { graph } = request;
  if (!graph?.nodes?.length) {
    return request;
  }
  let didChange = false;
  const sanitizedNodes = graph.nodes.map((node) => {
    const queryFilters = node.queryConfig?.filters;
    if (!queryFilters?.length) {
      return node;
    }
    let nodeChanged = false;
    const cleanedFilters: typeof queryFilters = [];
    for (const filter of queryFilters) {
      const cleaned = sanitizeFilterValuesForBackend(filter);
      if (cleaned === null) {
        nodeChanged = true;
        continue;
      }
      if (cleaned !== filter) {
        nodeChanged = true;
      }
      cleanedFilters.push(cleaned);
    }
    if (!nodeChanged) {
      return node;
    }
    didChange = true;
    return {
      ...node,
      queryConfig: {
        ...node.queryConfig,
        filters: cleanedFilters,
      },
    };
  });
  if (!didChange) {
    return request;
  }
  return {
    ...request,
    graph: {
      ...graph,
      nodes: sanitizedNodes,
    },
  };
};

type CanonicalCreatorAnalyticsResourceType = 'Universe' | 'Creator' | 'Group';

const CHART_RESOURCE_TO_CANONICAL: Record<
  AnalyticsChartResourceType,
  CanonicalCreatorAnalyticsResourceType
> = {
  [AnalyticsChartResourceType.Universe]: 'Universe',
  [AnalyticsChartResourceType.User]: 'Creator',
  [AnalyticsChartResourceType.Group]: 'Group',
};

// Gateway, ACE and benchmark enums use Creator for the chart's User resource.
export const mapChartResourceTypeToTargetResourceType = <
  TTargetResourceTypeEnum extends Record<CanonicalCreatorAnalyticsResourceType, unknown>,
>(
  resourceType: AnalyticsChartResourceType,
  targetResourceTypeEnum: TTargetResourceTypeEnum,
): TTargetResourceTypeEnum[CanonicalCreatorAnalyticsResourceType] => {
  const canonical = CHART_RESOURCE_TO_CANONICAL[resourceType];
  return targetResourceTypeEnum[canonical];
};
