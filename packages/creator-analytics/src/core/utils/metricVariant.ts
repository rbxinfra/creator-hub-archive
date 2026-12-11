import { VariantKind, type BreakdownSpec } from '@rbx/client-analytics-query-gateway/v1';
import type { MetricMetadata, PseudoDimensionMetadata } from '../types/metadata';

export const CorePseudoDimension = {
  PercentileType: 'PercentileType',
  AggregationType: 'AggregationType',
} as const;
export type CorePseudoDimension = (typeof CorePseudoDimension)[keyof typeof CorePseudoDimension];

/** A fanout dimension belongs to the metric mapping; it need not be a backend dimension. */
export const supportsCoreMetricDimension = (meta: MetricMetadata, dimension: string): boolean =>
  meta.supportedDimensions.includes(dimension) ||
  (meta.apiMapping.kind !== 'direct' && meta.apiMapping.dimension === dimension);

export type MetricVariantKind = 'percentile' | 'aggregation';

export type MetricVariantFanout = {
  readonly mode: 'fanout';
  readonly kind: MetricVariantKind;
};

export type MetricVariantSingle<
  TPercentile extends string = string,
  TAggregation extends string = string,
> =
  | {
      readonly mode: 'single';
      readonly kind: 'percentile';
      readonly value: TPercentile;
    }
  | {
      readonly mode: 'single';
      readonly kind: 'aggregation';
      readonly value: TAggregation;
    };

export type MetricVariant<
  TPercentile extends string = string,
  TAggregation extends string = string,
> = MetricVariantFanout | MetricVariantSingle<TPercentile, TAggregation>;

export type CoreMetricFanoutConfig = Extract<PseudoDimensionMetadata, { type: 'MetricFanout' }>;

export type CoreMetricFanoutDimensionInfo<TDimension extends string = CorePseudoDimension> = {
  readonly dimension: TDimension;
  readonly config: CoreMetricFanoutConfig;
};

const METRIC_VARIANT_KIND_TO_DIMENSION: Record<MetricVariantKind, CorePseudoDimension> = {
  percentile: CorePseudoDimension.PercentileType,
  aggregation: CorePseudoDimension.AggregationType,
};

const AVG_VALUE = 'AVG';
const AVERAGE_VALUE = 'AVERAGE';

export const isMetricVariantFanout = (
  metricVariant: MetricVariant | null | undefined,
): metricVariant is MetricVariantFanout => metricVariant?.mode === 'fanout';

export const metricVariantKindToCoreDimension = (kind: MetricVariantKind): CorePseudoDimension =>
  METRIC_VARIANT_KIND_TO_DIMENSION[kind];

export const dimensionToMetricVariantKind = (dimension: string): MetricVariantKind | undefined => {
  if (dimension === CorePseudoDimension.PercentileType) {
    return 'percentile';
  }
  if (dimension === CorePseudoDimension.AggregationType) {
    return 'aggregation';
  }
  return undefined;
};

export const getCoreFanoutOwnedDimension = (
  metricVariant: MetricVariant | null | undefined,
): CorePseudoDimension | undefined =>
  isMetricVariantFanout(metricVariant)
    ? metricVariantKindToCoreDimension(metricVariant.kind)
    : undefined;

const toScreamingSnakeCase = (value: string): string =>
  value
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replaceAll(/[^A-Za-z0-9]+/g, '_')
    .toUpperCase()
    .replaceAll(/^_+|_+$/g, '');

export const getStableVariantKey = (dimension: string, value: string): string => {
  const normalized = toScreamingSnakeCase(value);
  if (normalized === AVG_VALUE || normalized === AVERAGE_VALUE) {
    return AVERAGE_VALUE;
  }

  if (dimension === CorePseudoDimension.PercentileType) {
    const percentileMatch = /^P?(\d+)$/.exec(normalized);
    if (percentileMatch) {
      return `P${percentileMatch[1]}`;
    }
    return normalized;
  }

  return normalized;
};

export const getVariantKind = (dimension: string): VariantKind | null => {
  if (dimension === CorePseudoDimension.PercentileType) {
    return VariantKind.Percentile;
  }
  if (dimension === CorePseudoDimension.AggregationType) {
    return VariantKind.Aggregation;
  }
  return null;
};

export const getSupportedMetricFanoutValuesFromMeta = (
  meta: MetricMetadata,
): readonly string[] | undefined => {
  if (meta.apiMapping.kind === 'percentileFanout') {
    return Object.keys(meta.apiMapping.byPercentileType);
  }
  if (meta.apiMapping.kind === 'aggregationFanout') {
    return Object.keys(meta.apiMapping.byAggregationType);
  }
  return undefined;
};

export const resolveApiMetricFromMeta = (
  meta: MetricMetadata,
  dimensionValues: { readonly percentile?: string; readonly aggregationType?: string },
): string => {
  switch (meta.apiMapping.kind) {
    case 'direct':
      return meta.apiMapping.defaultMetric;
    case 'percentileFanout': {
      if (!dimensionValues.percentile) {
        return meta.apiMapping.defaultMetric;
      }
      return (
        meta.apiMapping.byPercentileType[dimensionValues.percentile] ??
        meta.apiMapping.defaultMetric
      );
    }
    case 'aggregationFanout': {
      if (!dimensionValues.aggregationType) {
        return meta.apiMapping.defaultMetric;
      }
      return (
        meta.apiMapping.byAggregationType[dimensionValues.aggregationType] ??
        meta.apiMapping.defaultMetric
      );
    }
    default: {
      const exhaustiveCheck: never = meta.apiMapping;
      throw new Error(`Unhandled metric API mapping: ${String(exhaustiveCheck)}`);
    }
  }
};

/**
 * Returns the values every supplied metric supports for a shared fanout
 * dimension. A metric that does not use the dimension is ignored; callers can
 * keep the catalog values when no metric contributes a constraint.
 */
export const getSupportedFilterDimensionOptionsFromMeta = (
  metricsMeta: readonly MetricMetadata[],
  filterDimension: string,
): string[] | undefined => {
  if (
    filterDimension !== CorePseudoDimension.PercentileType &&
    filterDimension !== CorePseudoDimension.AggregationType
  ) {
    return undefined;
  }

  const valuesByMetric = metricsMeta.flatMap((meta) => {
    if (meta.apiMapping.kind === 'direct' || meta.apiMapping.dimension !== filterDimension) {
      return [];
    }
    const supported = getSupportedMetricFanoutValuesFromMeta(meta);
    return supported ? [supported] : [];
  });

  const [firstValues, ...remainingValues] = valuesByMetric;
  if (firstValues === undefined) {
    return undefined;
  }

  return remainingValues.reduce<string[]>(
    (acc, values) => acc.filter((val) => values.includes(val)),
    [...firstValues],
  );
};

export const buildVariantBreakdownSpec = (
  breakdown: CoreMetricFanoutDimensionInfo<string>,
): BreakdownSpec => {
  const kind = getVariantKind(breakdown.dimension);
  if (kind == null) {
    throw new Error(`Unsupported metric variant breakdown ${breakdown.dimension}`);
  }
  return {
    variant: {
      kind,
      keys: breakdown.config.supportedDimensionValues.map((value) =>
        getStableVariantKey(breakdown.dimension, value),
      ),
    },
  };
};

/**
 * Page-level fanout is first-class `metricVariant` state. Leftover
 * PercentileType / AggregationType entries in `breakdown[]` are lifted so
 * older URLs and callers that still stuff variants into the dimension list
 * keep working until they rebase.
 */
export const splitCoreMetricVariantFromBreakdown = <
  TDimension extends string,
  TVariant extends MetricVariant = MetricVariant,
>(
  explicit: TVariant | null | undefined,
  breakdown: readonly TDimension[] | undefined,
): {
  metricVariant: TVariant | MetricVariantFanout | undefined;
  breakdown: TDimension[];
} => {
  const realBreakdown: TDimension[] = [];
  const liftedKinds: MetricVariantKind[] = [];
  breakdown?.forEach((dimension) => {
    const kind = dimensionToMetricVariantKind(dimension);
    if (kind !== undefined) {
      if (!liftedKinds.includes(kind)) {
        liftedKinds.push(kind);
      }
      return;
    }
    realBreakdown.push(dimension);
  });

  if (isMetricVariantFanout(explicit)) {
    return { metricVariant: explicit, breakdown: realBreakdown };
  }

  const liftedKind = liftedKinds[0];
  if (!liftedKind) {
    return { metricVariant: undefined, breakdown: realBreakdown };
  }
  return {
    metricVariant: { mode: 'fanout', kind: liftedKind },
    breakdown: realBreakdown,
  };
};

export const supportedCoreMetricVariantForDimensions = (
  metricVariant: MetricVariant | null | undefined,
  dimensions: readonly string[],
): MetricVariantFanout | undefined => {
  if (!isMetricVariantFanout(metricVariant)) {
    return undefined;
  }
  return dimensions.includes(metricVariantKindToCoreDimension(metricVariant.kind))
    ? metricVariant
    : undefined;
};

/**
 * AggregationType is always filter-only in the Explore picker (it is not a
 * breakdown chip) but URL aggregation fanout still applies on every chart
 * type. PercentileType is filter-only for Area / Duration charts — drop that
 * fanout from the request spec so those types keep a single series.
 */
export const coreMetricVariantAllowedForFilterOnlyDimensions = (
  metricVariant: MetricVariant | null | undefined,
  filterOnlyDimensions: readonly string[],
): MetricVariantFanout | undefined => {
  if (!isMetricVariantFanout(metricVariant)) {
    return undefined;
  }
  const owned = metricVariantKindToCoreDimension(metricVariant.kind);
  if (owned === CorePseudoDimension.AggregationType) {
    return metricVariant;
  }
  return filterOnlyDimensions.includes(owned) ? undefined : metricVariant;
};

export const serializeMetricVariantFanout = (
  metricVariant: MetricVariantFanout | null | undefined,
): string | null => (isMetricVariantFanout(metricVariant) ? metricVariant.kind : null);

export const deserializeMetricVariantFanout = (
  value: string | string[] | null | undefined,
): MetricVariantFanout | undefined => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === 'percentile' || raw === 'aggregation') {
    return { mode: 'fanout', kind: raw };
  }
  return undefined;
};

export const hasCoreMetricVariantFanout = (
  metricVariant: MetricVariant | null | undefined,
  breakdown?: readonly string[],
): boolean => {
  const { metricVariant: resolved } = splitCoreMetricVariantFromBreakdown(metricVariant, breakdown);
  return isMetricVariantFanout(resolved);
};

/** True when a real dimension or a metric-variant fanout will split the series. */
export const hasCoreChartBreakdown = (
  breakdown: readonly string[] | undefined,
  metricVariant?: MetricVariant | null,
): boolean => (breakdown?.length ?? 0) > 0 || hasCoreMetricVariantFanout(metricVariant, breakdown);

/**
 * Breakdown charts do not support period-over-period comparison in the UI unless the
 * caller opts in (comparison overlay or metric quota). Strip accidental comparison fetches
 * at the request layer so all chart types get consistent behavior.
 */
export const stripFetchComparisonForBreakdown = <
  TRequest extends {
    readonly breakdown?: readonly string[];
    readonly metricVariant?: MetricVariant;
  },
  TOptions extends {
    readonly fetchComparison?: unknown;
    readonly allowComparisonWithBreakdown?: boolean;
  },
>(
  request: TRequest,
  options?: TOptions,
): TOptions | undefined => {
  if (!options?.fetchComparison) {
    return options;
  }
  const hasBreakdown = hasCoreChartBreakdown(request.breakdown, request.metricVariant);
  if (hasBreakdown && !options.allowComparisonWithBreakdown) {
    return {
      ...options,
      fetchComparison: undefined,
    };
  }
  return options;
};
