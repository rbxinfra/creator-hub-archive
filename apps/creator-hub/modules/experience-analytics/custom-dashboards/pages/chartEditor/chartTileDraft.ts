import {
  RAQIV2AggregationType,
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2PercentileType,
  RAQIV2UIPseudoDimension,
} from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2UIMetricFanoutDimensionValues } from '@rbx/creator-hub-analytics-config';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ChartConfiguratorChartType } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import {
  getChartConfiguratorSourceFilterDimensionsByMetric,
  getSharedChartConfiguratorDimensions,
  toSelectableBreakdownDimensions,
  withoutSupersededDimensions,
} from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorDimensions';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import {
  chartConfiguratorDefaultMetric,
  isChartConfiguratorMetric,
} from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import type {
  ComparisonCustomStartDateValue,
  ComparisonOffsetValue,
} from '@modules/experience-analytics-shared/chartConfigurator/overlayUrlParams';
import type { OverlayOption } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorOverlaysControl';
import type { SmoothingOption } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorSmoothingControl';
import type { AnalyticsTableMetricColumn } from '@modules/experience-analytics-shared/components/RAQIV2/table/AnalyticsTableMetricColumn';
import { BenchmarkType } from '@modules/experience-analytics-shared/constants/BenchmarkType';
import type { TRAQISupportedFilterBarDimensions } from '@modules/experience-analytics-shared/constants/FilterDimensionConfig';
import type { BenchmarkOverlayType } from '@modules/experience-analytics-shared/hooks/useAnalyticsBenchmarks';
import {
  getFilterValueForDimension,
  updateFilterSingleValue,
  type UIFilters,
} from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import {
  getUIMetricFromAtomicMetricLike,
  getUIMetricsFromMetricLike,
  type ComputedMetric,
} from '@modules/experience-analytics-shared/types/ComputedMetric';
import { getSelectableGranularitiesForMetric } from '@modules/experience-analytics-shared/utils/selectableMetricGranularities';
import type { TUIGranularity } from '@modules/experience-analytics-shared/utils/seriesGranularities';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { getChartRows } from '../../layout/dashboardLayout';
import { flattenRows } from '../../layout/rowLayout';
import {
  GRANULARITY_TO_TIME_INTERVAL,
  TIME_INTERVAL_TO_GRANULARITY,
} from '../../synthesis/granularityMapping';
import {
  DEFAULT_CHART_GRANULARITY,
  type ChartTileConfig,
  type ChartOverlays,
  type ChartTileSmoothing,
  type CustomDashboardSummaryCardAggregation,
  type CustomDashboardConfig,
  type CustomDashboardTile,
  type DashboardMetricReference,
  type DashboardMetricVariantSelection,
  type SummaryCardAggregation,
  type SummaryCardTitleSource,
  type SummaryCardTileConfig,
  type TileFilter,
  type TimeInterval,
} from '../../types';
import { CustomDashboardSummaryCardAggregation as SummaryAggregation } from '../../types';
import { exploreChartTypeToTileChartType, isDurationChartType } from '../../utils/chartTypeMapping';
import { createTileId } from '../../utils/createTileId';
import { resolveDefaultChartAggregation } from '../../utils/resolveDefaultChartAggregation';
import { isSummaryCardAggregationSupported } from '../../utils/summaryCardAggregation';
import { isPersistableBreakdownDimension } from '../../utils/validators';

export const NEW_CHART_TILE_ROUTE_ID = 'new' as const;

export const SUPPORTED_SUMMARY_CARD_EDITOR_AGGREGATIONS = [
  SummaryAggregation.AverageOverTimePeriod,
  SummaryAggregation.Cumulative,
  SummaryAggregation.MostRecentDataPoint,
] as const satisfies readonly CustomDashboardSummaryCardAggregation[];

const SUPPORTED_SUMMARY_CARD_EDITOR_AGGREGATION_SET: ReadonlySet<string> = new Set(
  SUPPORTED_SUMMARY_CARD_EDITOR_AGGREGATIONS,
);
const CUSTOM_EVENT_NAME_DIMENSION_KEY: string = RAQIV2Dimension.CustomEventName;
const PERCENTILE_TYPE_PSEUDO_DIMENSION_KEY: string = RAQIV2UIPseudoDimension.PercentileType;
const AGGREGATION_TYPE_PSEUDO_DIMENSION_KEY: string = RAQIV2UIPseudoDimension.AggregationType;
const PLACE_FILTER_DIMENSION: string = RAQIV2Dimension.Place;
/**
 * Metric variants persist only on `variantSelections`, so these
 * pseudo-dimension filters are never carried over from a persisted tile.
 */
const METRIC_VARIANT_PSEUDO_DIMENSION_KEYS: ReadonlySet<string> = new Set([
  AGGREGATION_TYPE_PSEUDO_DIMENSION_KEY,
  PERCENTILE_TYPE_PSEUDO_DIMENSION_KEY,
]);

/**
 * Filter dimensions the chart editor's filter drawer exposes for `metric`.
 * The event selector owns `CustomEventName`, so the drawer never lists it.
 * Superseded dimensions stay offered only while a persisted filter still uses
 * them; otherwise their replacements take over.
 */
export function getChartEditorFilterDrawerDimensions(
  metric: TChartConfiguratorMetrics | null,
  inUseDimensions: readonly string[] = [],
): readonly TRAQISupportedFilterBarDimensions[] {
  if (!metric) {
    return [];
  }
  return withoutSupersededDimensions(
    getChartConfiguratorSourceFilterDimensionsByMetric([metric])[metric] ?? [],
    inUseDimensions,
  );
}

/**
 * Filter dimensions the chart editor can have changed during a session.
 * A metric switch runs `sanitizeFiltersForMetric`, which drops working filters
 * on dimensions only the previous metric exposed, so ownership spans both the
 * current metrics and the persisted tile's metrics. The event selector always
 * owns `CustomEventName`.
 *
 * Ownership must not come from the full `UIFilterDimension` union: it is far
 * wider than any drawer renders and would drop filters no editor shows.
 */
export function getChartEditorOwnedFilterDimensions(
  currentMetrics: readonly TChartConfiguratorMetrics[],
  existingMetrics: readonly TChartConfiguratorMetrics[],
): ReadonlySet<string> {
  return new Set<string>([
    ...[...currentMetrics, ...existingMetrics].flatMap((metric) =>
      getChartEditorFilterDrawerDimensions(metric),
    ),
    CUSTOM_EVENT_NAME_DIMENSION_KEY,
  ]);
}

/** Every chart-configurator metric a metric reference reads from. */
function getMetricReferenceSourceMetrics(
  reference: DashboardMetricReference | undefined,
): TChartConfiguratorMetrics[] {
  if (!reference) {
    return [];
  }
  const metrics = reference.computedMetric
    ? getUIMetricsFromMetricLike(reference.computedMetric)
    : [reference.metricKey];
  return metrics.filter((sourceMetric): sourceMetric is TChartConfiguratorMetrics =>
    isChartConfiguratorMetric(sourceMetric),
  );
}

const SUMMARY_CARD_EDITOR_OWNED_DIMENSIONS: ReadonlySet<string> = new Set([
  CUSTOM_EVENT_NAME_DIMENSION_KEY,
]);

function haveSameMetrics(
  left: readonly TChartConfiguratorMetrics[],
  right: readonly TChartConfiguratorMetrics[],
): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  return leftSet.size === rightSet.size && [...leftSet].every((metric) => rightSet.has(metric));
}

/**
 * Merge the editor's rebuilt filters with persisted filters the editor never
 * exposed. Rebuilt entries win; cleared editor-owned dimensions are not
 * resurrected; metric-variant pseudo-dimensions are never carried over; hidden
 * persisted filters keep their original relative order.
 *
 * After a metric switch, a preserved filter is kept only when every new metric
 * supports its dimension. This is the rule `sanitizeFiltersForMetric` applies
 * to the working filters, so preserved filters don't land on a metric that
 * can't apply them.
 */
function mergePersistedFilters({
  rebuiltFilters,
  existingFilters,
  editorOwnedDimensions,
  currentMetrics,
  existingMetrics,
}: {
  readonly rebuiltFilters: ReadonlyArray<TileFilter>;
  readonly existingFilters: ReadonlyArray<TileFilter> | undefined;
  readonly editorOwnedDimensions: ReadonlySet<string>;
  readonly currentMetrics: readonly TChartConfiguratorMetrics[];
  readonly existingMetrics: readonly TChartConfiguratorMetrics[];
}): TileFilter[] {
  if (!existingFilters || existingFilters.length === 0) {
    return [...rebuiltFilters];
  }
  const rebuiltDimensions = new Set(rebuiltFilters.map((f) => f.dimension));
  const switchedMetricDimensions = haveSameMetrics(currentMetrics, existingMetrics)
    ? null
    : new Set<string>(getSharedChartConfiguratorDimensions(currentMetrics));
  const preservedFilters = existingFilters.filter(
    (f) =>
      !METRIC_VARIANT_PSEUDO_DIMENSION_KEYS.has(f.dimension) &&
      !editorOwnedDimensions.has(f.dimension) &&
      !rebuiltDimensions.has(f.dimension) &&
      (switchedMetricDimensions === null || switchedMetricDimensions.has(f.dimension)),
  );
  return [...rebuiltFilters, ...preservedFilters];
}

export function isNewChartTileRoute(tileIdParam: string | undefined): boolean {
  return tileIdParam === NEW_CHART_TILE_ROUTE_ID;
}

export function metricVariantToSelections(
  metricVariant: TRAQIV2UIMetricFanoutDimensionValues | undefined,
): ReadonlyArray<DashboardMetricVariantSelection> | undefined {
  const selections: DashboardMetricVariantSelection[] = [];
  if (metricVariant?.percentile) {
    selections.push({
      pseudoDimensionKey: RAQIV2UIPseudoDimension.PercentileType,
      variantKey: metricVariant.percentile,
    });
  }
  if (metricVariant?.aggregationType) {
    selections.push({
      pseudoDimensionKey: RAQIV2UIPseudoDimension.AggregationType,
      variantKey: metricVariant.aggregationType,
    });
  }
  return selections.length > 0 ? selections : undefined;
}

export function selectionsToMetricVariant(
  selections: ReadonlyArray<DashboardMetricVariantSelection> | undefined,
): TRAQIV2UIMetricFanoutDimensionValues | undefined {
  const percentile = selections?.find(
    (selection) => selection.pseudoDimensionKey === PERCENTILE_TYPE_PSEUDO_DIMENSION_KEY,
  )?.variantKey;
  const aggregationType = selections?.find(
    (selection) => selection.pseudoDimensionKey === AGGREGATION_TYPE_PSEUDO_DIMENSION_KEY,
  )?.variantKey;
  if (!percentile && !aggregationType) {
    return undefined;
  }
  const validatedPercentile =
    percentile && isValidEnumValue(RAQIV2PercentileType, percentile) ? percentile : null;
  const validatedAggregationType =
    aggregationType && isValidEnumValue(RAQIV2AggregationType, aggregationType)
      ? aggregationType
      : null;
  if (!validatedPercentile && !validatedAggregationType) {
    return undefined;
  }
  return {
    percentile: validatedPercentile,
    aggregationType: validatedAggregationType,
  };
}

/**
 * Reads the live metric-variant (percentile / aggregation) selection out of the
 * chart configurator's working filters. The configurator stores variant choices
 * as `PercentileType` / `AggregationType` pseudo-dimension filters, so this is
 * the source of truth for the *current* selection at save time — deriving the
 * variant from the originally-hydrated tile instead would persist a stale value
 * after the user changes the variant.
 */
export function customEventFiltersToMetricVariant(
  filters: UIFilters,
): TRAQIV2UIMetricFanoutDimensionValues | undefined {
  return metricVariantFromColumnFilters(filters);
}

const metricVariantFromColumnFilters = (
  filters: readonly { dimension: string; values: readonly string[] }[] | undefined,
): TRAQIV2UIMetricFanoutDimensionValues | undefined => {
  if (!filters) {
    return undefined;
  }
  const percentileDimension: string = RAQIV2UIPseudoDimension.PercentileType;
  const aggregationDimension: string = RAQIV2UIPseudoDimension.AggregationType;
  const percentileValue = filters.find((filter) => filter.dimension === percentileDimension)
    ?.values[0];
  const aggregationValue = filters.find((filter) => filter.dimension === aggregationDimension)
    ?.values[0];
  const percentile =
    percentileValue && isValidEnumValue(RAQIV2PercentileType, percentileValue)
      ? percentileValue
      : null;
  const aggregationType =
    aggregationValue && isValidEnumValue(RAQIV2AggregationType, aggregationValue)
      ? aggregationValue
      : null;
  return percentile || aggregationType ? { percentile, aggregationType } : undefined;
};

const stripMetricVariantFilters = <
  TFilter extends { dimension: string; values: readonly string[] },
>(
  filters: readonly TFilter[] | undefined,
): TFilter[] | undefined => {
  if (!filters) {
    return undefined;
  }
  const percentileDimension: string = RAQIV2UIPseudoDimension.PercentileType;
  const aggregationDimension: string = RAQIV2UIPseudoDimension.AggregationType;
  const filtered = filters.filter(
    (filter) =>
      filter.dimension !== percentileDimension && filter.dimension !== aggregationDimension,
  );
  return filtered.length > 0
    ? filtered.map((filter) => ({ ...filter, values: [...filter.values] }))
    : undefined;
};

/**
 * Seeds a persisted metric variant into the configurator's initial working
 * filters so the variant survives the editor → save round-trip even when the
 * value was only stored on the persisted `variantSelections` (and not already
 * present as a pseudo-dimension filter). Existing filter selections win.
 */
export function mergeMetricVariantIntoFilters(
  filters: UIFilters,
  variant: TRAQIV2UIMetricFanoutDimensionValues | undefined,
): UIFilters {
  let next = filters;
  if (
    variant?.percentile &&
    getFilterValueForDimension(next, RAQIV2UIPseudoDimension.PercentileType, null) === null
  ) {
    next = updateFilterSingleValue(
      next,
      RAQIV2UIPseudoDimension.PercentileType,
      variant.percentile,
    );
  }
  if (
    variant?.aggregationType &&
    getFilterValueForDimension(next, RAQIV2UIPseudoDimension.AggregationType, null) === null
  ) {
    next = updateFilterSingleValue(
      next,
      RAQIV2UIPseudoDimension.AggregationType,
      variant.aggregationType,
    );
  }
  return next;
}

/**
 * Resolves the chart type to persist for a tile. Area tiles keep their type on
 * save until the user changes either the chart type or metric. Every other case
 * persists the live selection.
 */
export function resolveSavedChartType({
  persistedChartType,
  selectedChartType,
  hasUserSelectedChartType,
  hasUserSelectedMetric,
}: {
  readonly persistedChartType: ChartConfiguratorChartType | null;
  readonly selectedChartType: ChartConfiguratorChartType;
  readonly hasUserSelectedChartType: boolean;
  readonly hasUserSelectedMetric: boolean;
}): ChartConfiguratorChartType {
  if (
    persistedChartType === ChartType.Area &&
    !hasUserSelectedChartType &&
    !hasUserSelectedMetric
  ) {
    return ChartType.Area;
  }
  return selectedChartType;
}

function getMetricReferenceFromTile(tile: CustomDashboardTile): DashboardMetricReference {
  return tile.type === 'Chart'
    ? (tile.dataSpec.metrics[0]?.metric ?? { metricKey: RAQIV2Metric.DailyActiveUsers })
    : tile.metric;
}

export function findChartTileInConfig(
  config: CustomDashboardConfig,
  tileId: string,
): ChartTileConfig | null {
  return flattenRows(getChartRows(config)).find((tile) => tile.tileId === tileId) ?? null;
}

export function createDefaultChartTileDraft(tileId: string): ChartTileConfig {
  const defaultMetric: DashboardMetricReference = {
    metricKey: RAQIV2Metric.DailyActiveUsers,
  };
  return {
    tileId,
    type: 'Chart',
    dataSpec: {
      metrics: [
        {
          metric: defaultMetric,
          seriesKey: RAQIV2Metric.DailyActiveUsers,
        },
      ],
      aggregation: resolveDefaultChartAggregation(defaultMetric),
      granularity: DEFAULT_CHART_GRANULARITY,
      filters: [],
    },
    chartSpec: {
      chartType: ChartType.Spline,
    },
  };
}

export function timeIntervalToGranularity(timeInterval: TimeInterval): TUIGranularity | undefined {
  return TIME_INTERVAL_TO_GRANULARITY[timeInterval];
}

function granularityToTimeInterval(granularity: TUIGranularity): TimeInterval | undefined {
  return GRANULARITY_TO_TIME_INTERVAL[granularity];
}

function metricsConstrainingPersistedGranularity({
  metric,
  computedMetric,
}: {
  readonly metric: TChartConfiguratorMetrics;
  readonly computedMetric?: ComputedMetric | null;
}): readonly TChartConfiguratorMetrics[] {
  if (!computedMetric) {
    return [metric];
  }
  return computedMetric.sources.map((source) => getUIMetricFromAtomicMetricLike(source.metric));
}

function isGranularityIntrinsicallySupportedByEveryMetric(
  metrics: readonly TChartConfiguratorMetrics[],
  granularity: TUIGranularity,
): boolean {
  return metrics.every((item) => {
    const selectableGranularities = getSelectableGranularitiesForMetric(item);
    if (!selectableGranularities) {
      // Metrics missing from the codegen map keep the stored interval for
      // existing tiles (DSA-6135) rather than guessing a fallback.
      return true;
    }
    return selectableGranularities.includes(granularity);
  });
}

/**
 * Granularity written on save. Keep a stored interval that the metric can
 * honor even when the current dashboard *window* cannot preview it (Last 28
 * days + hourly). Coerce to the displayed interval when the metric itself
 * cannot render the request, or when a new tile still has the Day seed on a
 * short range the dropdown already coerced.
 */
export function resolvePersistedEditorGranularity({
  requestedGranularity,
  effectiveGranularity,
  isRequestedGranularitySupported,
  metric,
  computedMetric,
  isNewTile,
}: {
  readonly requestedGranularity: TUIGranularity;
  readonly effectiveGranularity: TUIGranularity;
  readonly isRequestedGranularitySupported: boolean;
  readonly metric: TChartConfiguratorMetrics;
  readonly computedMetric?: ComputedMetric | null;
  readonly isNewTile: boolean;
}): TUIGranularity {
  if (isRequestedGranularitySupported) {
    return requestedGranularity;
  }
  if (isNewTile) {
    return effectiveGranularity;
  }
  if (
    isGranularityIntrinsicallySupportedByEveryMetric(
      metricsConstrainingPersistedGranularity({ metric, computedMetric }),
      requestedGranularity,
    )
  ) {
    return requestedGranularity;
  }
  return effectiveGranularity;
}

function normalizeOptionalTitle(title: string): string | undefined {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export type ChartTileEditorOverlayState = {
  readonly overlayOption: OverlayOption;
  readonly benchmarkType: BenchmarkOverlayType | null;
  readonly comparisonOffset: ComparisonOffsetValue;
  readonly comparisonCustomStartDate: ComparisonCustomStartDateValue;
};

export function chartTileOverlaysToEditorState(
  overlays: ChartTileConfig['chartSpec']['overlays'] | undefined,
): ChartTileEditorOverlayState {
  const previousPeriod = overlays?.previousPeriod;
  if (previousPeriod) {
    return {
      overlayOption: 'period-over-period',
      benchmarkType: null,
      comparisonOffset:
        typeof previousPeriod === 'object' ? previousPeriod.relativeOffset : undefined,
      comparisonCustomStartDate:
        typeof previousPeriod === 'object' && previousPeriod.customStartTimeMs !== undefined
          ? new Date(previousPeriod.customStartTimeMs)
          : undefined,
    };
  }
  if (overlays?.genreBenchmark) {
    return {
      overlayOption: 'benchmarks',
      benchmarkType: BenchmarkType.Genre,
      comparisonOffset: undefined,
      comparisonCustomStartDate: undefined,
    };
  }
  if (overlays?.similarExperienceBenchmark) {
    return {
      overlayOption: 'benchmarks',
      benchmarkType: BenchmarkType.Similarity,
      comparisonOffset: undefined,
      comparisonCustomStartDate: undefined,
    };
  }
  if (overlays?.topExperienceBenchmark) {
    return {
      overlayOption: 'benchmarks',
      benchmarkType: null,
      comparisonOffset: undefined,
      comparisonCustomStartDate: undefined,
    };
  }
  if (overlays?.quota) {
    return {
      overlayOption: 'quota',
      benchmarkType: null,
      comparisonOffset: undefined,
      comparisonCustomStartDate: undefined,
    };
  }
  return {
    overlayOption: 'none',
    benchmarkType: null,
    comparisonOffset: undefined,
    comparisonCustomStartDate: undefined,
  };
}

export function editorOverlayStateToChartTileOverlays(
  overlayOption: OverlayOption,
  benchmarkType: BenchmarkOverlayType | null,
  comparisonOffset?: ComparisonOffsetValue,
  comparisonCustomStartDate?: ComparisonCustomStartDateValue,
): ChartOverlays | undefined {
  if (overlayOption === 'period-over-period') {
    if (comparisonOffset || comparisonCustomStartDate) {
      return {
        previousPeriod: {
          relativeOffset: comparisonOffset,
          customStartTimeMs: comparisonCustomStartDate?.getTime(),
        },
      };
    }
    return { previousPeriod: true };
  }
  if (overlayOption === 'benchmarks') {
    if (benchmarkType === BenchmarkType.Genre) {
      return { genreBenchmark: true };
    }
    if (benchmarkType === BenchmarkType.Similarity) {
      return { similarExperienceBenchmark: true };
    }
    return { topExperienceBenchmark: true };
  }
  if (overlayOption === 'quota') {
    return { quota: true };
  }
  return undefined;
}

export function chartTileSmoothingToEditorState(
  smoothing: ChartTileSmoothing | undefined,
): SmoothingOption {
  return smoothing === 'weekly' ? 'l7-moving-average' : 'none';
}

function editorSmoothingToChartTileSmoothing(
  smoothingOption: SmoothingOption,
): ChartTileSmoothing | undefined {
  return smoothingOption === 'l7-moving-average' ? 'weekly' : undefined;
}

function isSupportedSummaryCardEditorAggregation(
  aggregation: SummaryCardAggregation,
): aggregation is CustomDashboardSummaryCardAggregation {
  return SUPPORTED_SUMMARY_CARD_EDITOR_AGGREGATION_SET.has(aggregation);
}

export function normalizeSummaryCardEditorAggregation(
  aggregation: SummaryCardAggregation | undefined,
): CustomDashboardSummaryCardAggregation {
  return aggregation && isSupportedSummaryCardEditorAggregation(aggregation)
    ? aggregation
    : SummaryAggregation.AverageOverTimePeriod;
}

export type BuildChartTileFromEditorArgs = {
  readonly tileId: string;
  readonly metric: TChartConfiguratorMetrics;
  readonly metricVariant?: TRAQIV2UIMetricFanoutDimensionValues;
  readonly computedMetric?: ComputedMetric | null;
  readonly chartType: ChartConfiguratorChartType;
  readonly breakdownDimensions?: readonly string[];
  readonly granularity: TUIGranularity;
  readonly title?: string;
  readonly overlayOption?: OverlayOption;
  readonly benchmarkType?: BenchmarkOverlayType | null;
  readonly comparisonOffset?: ComparisonOffsetValue;
  readonly comparisonCustomStartDate?: ComparisonCustomStartDateValue;
  readonly smoothingOption?: SmoothingOption;
  readonly filters?: UIFilters;
  /** Complete ordered table columns, including the leftmost column. */
  readonly tableColumns?: readonly AnalyticsTableMetricColumn[];
  readonly existing?: ChartTileConfig;
};

export type BuildSummaryCardTileFromEditorArgs = {
  readonly tileId: string;
  readonly metric: TChartConfiguratorMetrics;
  readonly metricVariant?: TRAQIV2UIMetricFanoutDimensionValues;
  readonly aggregation: SummaryCardTileConfig['aggregation'];
  readonly title?: string;
  readonly titleSource?: SummaryCardTitleSource;
  /** Working filters from the summary-card editor (e.g. CustomEventName). */
  readonly filters?: UIFilters;
  readonly existing?: SummaryCardTileConfig;
};

export function buildChartTileFromEditor({
  tileId,
  metric,
  metricVariant,
  computedMetric,
  chartType,
  breakdownDimensions,
  granularity,
  title,
  overlayOption,
  benchmarkType,
  comparisonOffset,
  comparisonCustomStartDate,
  smoothingOption,
  filters,
  tableColumns,
  existing,
}: BuildChartTileFromEditorArgs): ChartTileConfig | null {
  const persistedChartType = exploreChartTypeToTileChartType(chartType);
  if (!persistedChartType) {
    return null;
  }
  const timeInterval = isDurationChartType(persistedChartType)
    ? 'Cumulative'
    : granularityToTimeInterval(granularity);
  const nextOverlays =
    overlayOption === undefined
      ? existing?.chartSpec.overlays
      : editorOverlayStateToChartTileOverlays(
          overlayOption,
          benchmarkType ?? null,
          comparisonOffset,
          comparisonCustomStartDate,
        );
  const nextSmoothing =
    smoothingOption === undefined
      ? existing?.chartSpec.smoothing
      : editorSmoothingToChartTileSmoothing(smoothingOption);
  const rebuiltFilters =
    filters === undefined
      ? (existing?.dataSpec.filters ?? [])
      : filters
          // Metric-variant selections persist canonically on `variantSelections`
          // (built below). Drop the pseudo-dimension filters so the variant has a
          // single source of truth and does not double-persist into `dataSpec.filters`.
          .filter(
            (filter) =>
              filter.dimension !== RAQIV2UIPseudoDimension.AggregationType &&
              filter.dimension !== RAQIV2UIPseudoDimension.PercentileType,
          )
          .map((filter) => ({
            dimension: filter.dimension,
            values: [...filter.values],
          }));
  // Preserve persisted filters on dimensions the chart editor never exposed.
  // Editor-owned dimensions missing from `rebuiltFilters` were cleared or
  // dropped by the configurator and must not be resurrected.
  const currentMetrics = computedMetric
    ? getMetricReferenceSourceMetrics({ computedMetric })
    : [metric];
  const existingMetrics = getMetricReferenceSourceMetrics(existing?.dataSpec.metrics[0]?.metric);
  const persistedFilters = mergePersistedFilters({
    rebuiltFilters,
    existingFilters: existing?.dataSpec.filters,
    editorOwnedDimensions: getChartEditorOwnedFilterDimensions(currentMetrics, existingMetrics),
    currentMetrics,
    existingMetrics,
  });
  const primaryMetricReference: DashboardMetricReference = computedMetric
    ? { computedMetric, variantSelections: metricVariantToSelections(metricVariant) }
    : { metricKey: metric, variantSelections: metricVariantToSelections(metricVariant) };
  const primaryMetric: ChartTileConfig['dataSpec']['metrics'][number] = {
    metric: primaryMetricReference,
    seriesKey: metric,
  };
  const primaryVariantSelections = metricVariantToSelections(metricVariant);
  const tableColumnsToPersist: readonly AnalyticsTableMetricColumn[] = tableColumns ?? [
    computedMetric
      ? { type: 'formula', key: metric, metric: computedMetric }
      : { type: 'metric', key: metric, metric },
  ];
  const persistedMetrics =
    chartType === ChartType.Table
      ? tableColumnsToPersist.flatMap((column) => {
          if (column.metric === null) {
            return [];
          }
          const columnVariantSelections =
            column.type === 'metric'
              ? (metricVariantToSelections(metricVariantFromColumnFilters(column.filters)) ??
                (column.metric === metric ? primaryVariantSelections : undefined))
              : undefined;
          return [
            {
              metric:
                column.type === 'formula'
                  ? { computedMetric: column.metric }
                  : {
                      metricKey: column.metric,
                      ...(columnVariantSelections
                        ? { variantSelections: columnVariantSelections }
                        : {}),
                    },
              seriesKey: column.key,
              ...(column.type === 'metric'
                ? { filters: stripMetricVariantFilters(column.filters) }
                : {}),
            },
          ];
        })
      : [primaryMetric];
  if (persistedMetrics.length === 0) {
    return null;
  }
  return {
    ...existing,
    tileId,
    type: 'Chart',
    ...(title === undefined ? {} : { title: normalizeOptionalTitle(title) }),
    dataSpec: {
      ...(existing?.dataSpec ?? { metrics: [] }),
      metrics: persistedMetrics,
      aggregation:
        existing?.dataSpec.aggregation ?? resolveDefaultChartAggregation(primaryMetricReference),
      breakdownDimensions:
        breakdownDimensions && breakdownDimensions.length > 0
          ? toSelectableBreakdownDimensions(
              breakdownDimensions.filter(isPersistableBreakdownDimension),
            )
          : undefined,
      granularity: timeInterval ?? existing?.dataSpec.granularity ?? DEFAULT_CHART_GRANULARITY,
      filters: persistedFilters,
    },
    chartSpec: {
      ...existing?.chartSpec,
      chartType: persistedChartType,
      ...(nextOverlays ? { overlays: nextOverlays } : { overlays: undefined }),
      ...(nextSmoothing ? { smoothing: nextSmoothing } : { smoothing: undefined }),
    },
  };
}

export function buildSummaryCardTileFromEditor({
  tileId,
  metric,
  metricVariant,
  aggregation,
  title,
  titleSource,
  filters,
  existing,
}: BuildSummaryCardTileFromEditorArgs): SummaryCardTileConfig | null {
  const normalizedAggregation = normalizeSummaryCardEditorAggregation(aggregation);
  if (!isSummaryCardAggregationSupported(metric, normalizedAggregation)) {
    return null;
  }
  const rebuiltSummaryFilters =
    filters === undefined
      ? (existing?.filters ?? [])
      : filters
          // Metric-variant selections persist canonically on `variantSelections`
          // (built below). Drop the pseudo-dimension filters so the variant has a
          // single source of truth and does not double-persist into `filters`.
          .filter(
            (filter) =>
              filter.dimension !== RAQIV2UIPseudoDimension.AggregationType &&
              filter.dimension !== RAQIV2UIPseudoDimension.PercentileType,
          )
          .map((filter) => ({
            dimension: filter.dimension,
            values: [...filter.values],
          }));
  // Preserve persisted filters the summary-card dialog never exposes. Do not
  // restore CustomEventName when the dialog submits an empty filter list
  // (e.g. after switching away from a custom-event metric).
  const persistedFilters = mergePersistedFilters({
    rebuiltFilters: rebuiltSummaryFilters,
    existingFilters: existing?.filters,
    editorOwnedDimensions: SUMMARY_CARD_EDITOR_OWNED_DIMENSIONS,
    currentMetrics: [metric],
    existingMetrics: getMetricReferenceSourceMetrics(existing?.metric),
  });
  return {
    ...existing,
    tileId,
    type: 'SummaryCard',
    ...(title === undefined ? {} : { title: normalizeOptionalTitle(title) }),
    titleSource: titleSource ?? existing?.titleSource,
    metric: { metricKey: metric, variantSelections: metricVariantToSelections(metricVariant) },
    aggregation: normalizedAggregation,
    filters: persistedFilters,
  };
}

function chartTileEditorComparisonPayload(tile: ChartTileConfig): ChartTileConfig {
  return {
    tileId: tile.tileId,
    type: tile.type,
    title: tile.title,
    dataSpec: tile.dataSpec,
    chartSpec: tile.chartSpec,
  };
}

export function hasChartTileEditorChanges({
  isNewTile,
  existingTile,
  draftTile,
}: {
  readonly isNewTile: boolean;
  readonly existingTile: ChartTileConfig | null;
  readonly draftTile: ChartTileConfig | null;
}): boolean {
  if (!draftTile) {
    return false;
  }
  if (isNewTile) {
    return true;
  }
  if (!existingTile) {
    return false;
  }
  return (
    JSON.stringify(chartTileEditorComparisonPayload(existingTile)) !==
    JSON.stringify(chartTileEditorComparisonPayload(draftTile))
  );
}

const areReadonlyStringArraysEqual = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((value, index) => value === right[index]);

/**
 * Rebase a loaded chart tile's Place filter to the hydrated live values so a
 * missing-place coerce does not look like an editor edit. Remote is corrected
 * on the next explicit Save.
 */
export function hydrateChartTilePlaceFilter(
  tile: ChartTileConfig,
  placeValues: readonly string[],
): ChartTileConfig {
  const existingPlace = tile.dataSpec.filters.find(
    (filter) => filter.dimension === PLACE_FILTER_DIMENSION,
  );
  const existingPlaceValues = existingPlace?.values ?? [];
  if (areReadonlyStringArraysEqual(existingPlaceValues, placeValues)) {
    return tile;
  }
  const otherFilters = tile.dataSpec.filters.filter(
    (filter) => filter.dimension !== PLACE_FILTER_DIMENSION,
  );
  const nextFilters =
    placeValues.length === 0
      ? otherFilters
      : [...otherFilters, { dimension: PLACE_FILTER_DIMENSION, values: [...placeValues] }];
  return {
    ...tile,
    dataSpec: {
      ...tile.dataSpec,
      filters: nextFilters,
    },
  };
}

export function resolveInitialEditorMetric(
  tile: CustomDashboardTile | null,
  allowedMetrics: readonly TChartConfiguratorMetrics[],
): TChartConfiguratorMetrics | null {
  if (!tile) {
    return null;
  }
  const reference = getMetricReferenceFromTile(tile);
  const fromTile = reference.metricKey;
  if (fromTile && isChartConfiguratorMetric(fromTile) && allowedMetrics.includes(fromTile)) {
    return fromTile;
  }
  if (allowedMetrics.includes(chartConfiguratorDefaultMetric)) {
    return chartConfiguratorDefaultMetric;
  }
  return allowedMetrics[0] ?? null;
}

/**
 * `allowedMetrics` plus every metric stored on the tile, including each table column's, so a saved
 * tile keeps its metrics after the flag that offers them for new charts turns off.
 */
export function getTileAllowedMetrics(
  tile: CustomDashboardTile | null,
  allowedMetrics: readonly TChartConfiguratorMetrics[],
): readonly TChartConfiguratorMetrics[] {
  if (!tile) {
    return allowedMetrics;
  }
  const storedMetricKeys =
    tile.type === 'Chart'
      ? tile.dataSpec.metrics.flatMap(({ metric }) => getMetricReferenceSourceMetrics(metric))
      : getMetricReferenceSourceMetrics(tile.metric);
  const missingMetrics = new Set(
    storedMetricKeys.filter((metric) => !allowedMetrics.includes(metric)),
  );
  return missingMetrics.size > 0 ? [...allowedMetrics, ...missingMetrics] : allowedMetrics;
}

export function mintChartTileIdForSave(isNewTile: boolean, existingTileId?: string): string {
  return isNewTile ? createTileId() : (existingTileId ?? createTileId());
}
