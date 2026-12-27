import {
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2MetricToSupportedDimensions as RAQIV2MetricToSupportedDimensionsFromCodegenConfig,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import { isValidArrayEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  getFilterBarDimensionForRAQIV2Dimension,
  type TRAQISupportedFilterBarDimensions,
} from '../constants/FilterDimensionConfig';
import type { ChartConfiguratorChartType } from './ChartConfiguratorChartTypes';
import type { TChartConfiguratorMetrics } from './chartConfiguratorMetricsConfig';

/**
 * Dimensions shown in the filter bar that must not appear as breakdown options
 * in Explore or the custom-dashboard chart editor.
 *
 * Place is not in this list. RAQI already lists it for Explore-enabled
 * performance, HTTP, and matchmaking metrics, and both surfaces offer whatever
 * `getChartConfiguratorDimensions` returns after this exclusion.
 *
 * TODO(gperkins@20260120): DSA-2262 move this to the dimension display config
 */
export const ChartConfiguratorFilterOnlyDimensions = [
  RAQIV2Dimension.Country,
  RAQIV2Dimension.Locale,
  RAQIV2Dimension.ItemSku,
  RAQIV2UIPseudoDimension.AggregationType,
] as const satisfies readonly TRAQIV2Dimension[];

const tableFilterOnlyDimensions = ChartConfiguratorFilterOnlyDimensions.filter(
  (dimension) => dimension !== RAQIV2Dimension.ItemSku,
);

/**
 * Raw PlaceVersion is unbounded. Selectable breakdowns use LatestPlaceVersion,
 * the existing Top-N pseudo-dimension from the analytics config.
 */
export const toSelectableBreakdownDimension = (dimension: TRAQIV2Dimension): TRAQIV2Dimension =>
  dimension === RAQIV2Dimension.PlaceVersion
    ? RAQIV2UIPseudoDimension.LatestPlaceVersion
    : dimension;

export const toSelectableBreakdownDimensions = (
  dimensions: readonly TRAQIV2Dimension[],
): TRAQIV2Dimension[] => {
  const seen = new Set<TRAQIV2Dimension>();
  const result: TRAQIV2Dimension[] = [];
  for (const dimension of dimensions) {
    const selectable = toSelectableBreakdownDimension(dimension);
    if (seen.has(selectable)) {
      continue;
    }
    seen.add(selectable);
    result.push(selectable);
  }
  return result;
};

/**
 * Legacy dimensions stay queryable so saved URLs, dashboards, and alerts keep
 * working. Selectors offer only the replacement unless the legacy dimension is
 * already in use.
 */
const SupersededDimensionReplacements: ReadonlyMap<string, readonly TRAQIV2Dimension[]> = new Map<
  string,
  readonly TRAQIV2Dimension[]
>([
  [
    RAQIV2Dimension.AcquisitionSource,
    [RAQIV2Dimension.FirstPlayAcquisitionSource, RAQIV2Dimension.SessionAcquisitionSource],
  ],
  [
    RAQIV2UIPseudoDimension.TopAcquisitionSources,
    [
      RAQIV2UIPseudoDimension.TopFirstPlayAcquisitionSources,
      RAQIV2Dimension.FirstPlayAcquisitionSource,
    ],
  ],
  [
    RAQIV2UIPseudoDimension.TopFirstPlayAcquisitionSources,
    [RAQIV2Dimension.FirstPlayAcquisitionSource],
  ],
]);

export const withoutSupersededDimensions = <TDimension extends string>(
  dimensions: readonly TDimension[],
  inUseDimensions: readonly string[] = [],
): TDimension[] =>
  dimensions.filter(
    (dimension) =>
      inUseDimensions.includes(dimension) ||
      !SupersededDimensionReplacements.get(dimension)?.some((replacement) =>
        dimensions.some((offered) => offered === replacement),
      ),
  );

/**
 * Maps a superseded dimension from an old URL to the first replacement the
 * surface supports, so bookmarks keep working after a page swaps the legacy
 * dimension for its replacement. Returns null when the surface still supports
 * the legacy dimension or none of its replacements.
 */
export const toSupportedReplacementDimension = (
  dimension: string,
  supportedDimensions: ReadonlySet<string>,
): TRAQIV2Dimension | null => {
  if (supportedDimensions.has(dimension)) {
    return null;
  }
  return (
    SupersededDimensionReplacements.get(dimension)?.find((replacement) =>
      supportedDimensions.has(replacement),
    ) ?? null
  );
};

/**
 * Some dimensions are supported as breakdowns in general, but may not be suitable or provide
 * any value for specific chart types. i.e. percentile breakdowns don't make sense for stacked area charts
 * This function allows us to filter out those dimensions
 */
export const getChartConfiguratorFilterOnlyDimensions = (
  chartType: ChartConfiguratorChartType | null,
): readonly TRAQIV2Dimension[] => {
  if (chartType === ChartType.Table) {
    return tableFilterOnlyDimensions;
  }
  if (
    chartType === ChartType.Area ||
    // DurationSpline/DurationArea: makeRAQIV2Request's metric fanout path doesn't
    // preserve the duration bucket dimension, so percentile breakdowns return
    // aggregate values instead of per-bucket curves. Exclude until infra is fixed.
    chartType === ChartType.DurationArea ||
    chartType === ChartType.DurationSpline
  ) {
    return [...ChartConfiguratorFilterOnlyDimensions, RAQIV2UIPseudoDimension.PercentileType];
  }
  return ChartConfiguratorFilterOnlyDimensions;
};

const mapRecordValues = <T, U>(obj: Record<string, T>, fn: (value: T) => U): Record<string, U> => {
  return Object.fromEntries(Object.entries(obj).map(([key, value]) => [key, fn(value)]));
};

// Derive the exclusion set from every key of the merged display config (both base
// dimensions and pseudo-dimensions) so that explore-mode-disabled pseudo-dimensions
// (e.g. TopProductKeyForRevenue) are also excluded from breakdown options.
const ChartConfiguratorExcludedDimensionFromCodegenConfig =
  // oxlint-disable-next-line typescript/no-unsafe-enum-assignment, typescript/no-unsafe-type-assertion -- RAQIV2DimensionDisplayConfig keys are generated from TRAQIV2Dimension (base + pseudo dimensions).
  (Object.keys(RAQIV2DimensionDisplayConfig) as TRAQIV2Dimension[]).filter(
    (dimension) => RAQIV2DimensionDisplayConfig[dimension].isExploreModeDisabled === true,
  );

const buildChartConfiguratorDimensionMap = (
  includeItemSku: boolean,
): typeof RAQIV2MetricToSupportedDimensionsFromCodegenConfig =>
  mapRecordValues(RAQIV2MetricToSupportedDimensionsFromCodegenConfig, (dimensions) =>
    dimensions.filter(
      (dimension) =>
        (includeItemSku && dimension === RAQIV2Dimension.ItemSku) ||
        !isValidArrayEnumValue(ChartConfiguratorExcludedDimensionFromCodegenConfig, dimension),
    ),
  );

const RAQIV2MetricToSupportedDimensions = buildChartConfiguratorDimensionMap(false);
const chartConfiguratorDimensionsWithItemSku = buildChartConfiguratorDimensionMap(true);

type ChartConfiguratorDimensionOptions = Readonly<{ includeItemSku?: boolean }>;

/**
 * Returns all dimensions supported by a metric, including dimensions hidden from
 * Explore selectors. Non-Explore consumers, such as Assistant charts, should
 * use this capability map when validating server-provided filters and breakdowns.
 */
export const getMetricSupportedDimensions = (
  metric: TChartConfiguratorMetrics,
): readonly TRAQIV2Dimension[] => RAQIV2MetricToSupportedDimensionsFromCodegenConfig[metric] ?? [];

/** If there are any metrics' dimensions that need to change based on a feature flag, implement that here */
const getChartConfiguratorDimensions = (
  options?: ChartConfiguratorDimensionOptions,
): Record<TChartConfiguratorMetrics, readonly TRAQIV2Dimension[]> => ({
  ...(options?.includeItemSku
    ? chartConfiguratorDimensionsWithItemSku
    : RAQIV2MetricToSupportedDimensions),
});

export type ChartConfiguratorSourceFilterDimensionsByMetric = Partial<
  Record<TChartConfiguratorMetrics, readonly TRAQISupportedFilterBarDimensions[]>
>;

/**
 * Returns the filter dimensions available to each operations-mode source card.
 * Source cards provide their own metric context, so dynamic dimensions remain
 * available and resolve options against the correct source metric.
 */
export const getChartConfiguratorSourceFilterDimensionsByMetric = (
  metrics: readonly TChartConfiguratorMetrics[],
): ChartConfiguratorSourceFilterDimensionsByMetric => {
  const chartConfiguratorDimensions = getChartConfiguratorDimensions();
  const result: ChartConfiguratorSourceFilterDimensionsByMetric = {};

  metrics.forEach((metric) => {
    const dimensions = [
      ...new Set(
        (chartConfiguratorDimensions[metric] ?? [])
          .filter((dimension) => {
            if (dimension === RAQIV2Dimension.CustomEventName) {
              return false;
            }
            return !(
              dimension === RAQIV2UIPseudoDimension.AggregationType &&
              metric === RAQIV2UIMetric.CustomEventsV2
            );
          })
          .flatMap((dimension) => getFilterBarDimensionForRAQIV2Dimension(dimension) ?? []),
      ),
    ];
    if (dimensions.length > 0) {
      result[metric] = dimensions;
    }
  });

  return result;
};

const getSharedChartConfiguratorDimensions = (
  metrics: readonly TChartConfiguratorMetrics[],
  options?: ChartConfiguratorDimensionOptions,
): readonly TRAQIV2Dimension[] => {
  if (metrics.length === 0) {
    return [];
  }

  const chartConfiguratorDimensions = getChartConfiguratorDimensions(options);
  const firstMetric = metrics[0];
  if (firstMetric === undefined) {
    return [];
  }
  const otherMetrics = metrics.slice(1);
  const firstMetricDimensions = chartConfiguratorDimensions[firstMetric] || [];
  return firstMetricDimensions.filter((dimension) =>
    otherMetrics.every((sourceMetric) =>
      (chartConfiguratorDimensions[sourceMetric] || []).includes(dimension),
    ),
  );
};

export { getChartConfiguratorDimensions, getSharedChartConfiguratorDimensions };
