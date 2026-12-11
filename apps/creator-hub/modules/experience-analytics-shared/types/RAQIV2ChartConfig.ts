import type { ChartColor, ChartStyleMode } from '@rbx/analytics-ui';
import type { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import type { TSystemBannerProps } from '@rbx/foundation-ui';
import type AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { FormattedText, TranslationKey } from '@modules/analytics-translations/types';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import type { RAQIV2SummarySpec } from '../adapters/genericRAQIV2ChartSummaryAdapter';
import type { TRAQIV2NumericUIMetric } from '../constants/AnalyticsMetricDisplayConfig';
import type { SpecOverride } from '../utils/computeRAQIV2SpecOverride';
import type { ComparisonConfig } from './ComparisonConfig';
import type { ComputedMetric } from './ComputedMetric';
import type { ChartOverlays } from './RAQIV2ChartSpec';
import type { RAQIV2TranslationDependencies } from './RAQIV2DimensionRenderer';

export type TGenericRAQIV2Sort = {
  byBreakdownTotal?: boolean;
};

export type ChartConfigDisplayOptions = {
  hideTotalSeriesInChart?: boolean;
  // This remains chart-level because bar/map paths use it to determine total-series fetch behavior.
  labelDataAsPercent?: boolean;
  tooltipDataAsPercent?: boolean;
  shareYAxis?: boolean;
};

export type BarChartDisplayOptions = Pick<ChartConfigDisplayOptions, 'labelDataAsPercent'>;
export type SplineChartDisplayOptions = Pick<ChartConfigDisplayOptions, 'hideTotalSeriesInChart'>;
export type DurationSplineChartDisplayOptions = SplineChartDisplayOptions;
export type PieChartDisplayOptions = Pick<
  ChartConfigDisplayOptions,
  'labelDataAsPercent' | 'tooltipDataAsPercent'
>;

type MetricConfig = {
  metric: TRAQIV2NumericUIMetric;
  overrides: SpecOverride;
};

export enum ChartDisplayContext {
  Scorecard = 'scorecard',
  Explore = 'explore',
  Snapshot = 'snapshot',
}

type ChartConfigBase = MetricConfig & {
  type: AnalyticsComponentType.Chart;
  chartKey?: string;
  titleKey: TranslationKey;
  titleKeyByContext?: Partial<Record<ChartDisplayContext, TranslationKey>>;
  definitionTooltipKey?: TranslationKey;
  chartType: ChartType;
  chartStyleMode?: ChartStyleMode;
  summarySpec?: RAQIV2SummarySpec;
  titleKeyByGranularity?: Partial<Record<RAQIV2MetricGranularity, TranslationKey>>;
  // Saves `titleKey` as the title of tiles added to a custom dashboard. Without it, those tiles
  // follow their metric's name, so leave it off charts whose title depends on granularity.
  keepTitleOnDashboardTile?: boolean;
  definitionTooltipKeyByGranularity?: Partial<Record<RAQIV2MetricGranularity, TranslationKey>>;
  chartHeight?: number;
  inRoundedComparisonChipContext?: boolean;
  chartBanner?: TSystemBannerProps;
  overlays?: ChartOverlays;
  comparison?: ComparisonConfig;
  // Custom-dashboard authored chart title, rendered ahead of `titleKey` when set
  // (see custom-dashboards synthesis). Optional so predefined configs are unaffected.
  titleLabel?: string;
  // ACE metric carried alongside the atomic `metric`. Predefined L7 charts and
  // custom-dashboard tiles set this so queries use L7 smoothing of the base
  // metric instead of leftover `L7Average*` identities. AnalyticsConfigChart
  // puts this on `spec.metric` when present.
  computedMetric?: ComputedMetric;
};

export type BarChartConfig = {
  chartType: ChartType.Bar;
  labelDataAsPercent?: boolean;
  // TODO(@yhe-cn, 04/09/2024): might wanna generalize sort and breakdownLimit for all chart type
  sort?: TGenericRAQIV2Sort;
  breakdownLimit?: number;
};

export type MapAndBarChartConfig = Omit<BarChartConfig, 'chartType'> & {
  chartType: ChartType.Map;
  mapLegendSplits?: number[];
};

export type ColumnChartConfig = {
  chartType: ChartType.Column;
  hideTotalSeriesBecauseAllBreakdownsAreUniformlyPositiveOrNegative?: boolean;
  stacking?: boolean;
};

/**
 * Normalized quota line configuration consumed by spline charts. The shape is
 * derived from the metric's `quotaConfig` in the developer-analytics display
 * config (see `TRAQIV2MetricDisplayConfig.quotaConfig`):
 *
 * - `Metric`: `{ metric: <quotaMetric> }` — render the quota line from a
 *   backend metric query (existing behavior).
 * - `Static`: `{ staticValue, color?, label?, hideLegend? }` — render a flat
 *   horizontal line at `value`. No network fetch is performed and no quota
 *   summary is computed.
 *
 * The normalization to this discriminated union happens once in
 * `normalizeCodegenQuotaConfig` (and its `getQuotaConfigForMetric` wrapper) so
 * the rest of the chart pipeline doesn't have to worry about the
 * optional-fields shape coming out of codegen.
 */
export type QuotaConfig =
  | { type: 'Metric'; metric: TRAQIV2NumericUIMetric }
  | {
      type: 'Static';
      value: number;
      color?: ChartColor;
      labelKey?: TranslationKey;
      hideLegend?: boolean;
    };

/**
 * A fixed shaded band drawn behind a spline chart's series, e.g. the expected
 * 1–5% range for a click-through rate.
 *
 * This is deliberately *not* `ChartOverlay.benchmark()`. That overlay renders
 * percentiles fetched per universe from the analytics-benchmark service, and
 * `allowBenchmarks` refuses to run it on a chart with a breakdown. A constant
 * band has no such constraint: its bounds are the same for every experience
 * and every date, so it stays meaningful behind a fan of breakdown series.
 *
 * `low` and `high` are in the metric's own storage unit, which is rarely the
 * unit the axis displays. A metric declared `Percentage01` stores a fraction,
 * so a 1–5% band is `{ low: 0.01, high: 0.05 }`, not `{ low: 1, high: 5 }`.
 *
 * The two strings are resolvers rather than plain values because the
 * translation sync check requires the English text and its translator
 * description to be string literals at the `tPendingTranslation` call site. A
 * resolver keeps that call — and therefore the copy — in the feature's own
 * config file instead of hoisting it into this shared module.
 */
export type ConstantBandConfig = {
  low: number;
  high: number;
  /** Legend entry and tooltip heading for the band. */
  label: (translationDependencies: RAQIV2TranslationDependencies) => FormattedText;
  /** Tooltip body, given the already-formatted bounds. */
  tooltip: (
    translationDependencies: RAQIV2TranslationDependencies,
    bounds: { bottom: FormattedText; top: FormattedText },
  ) => FormattedText;
};

export type SplineChartConfig = {
  chartType: ChartType.Spline;
  hideTotalSeriesInChart?: boolean;
  /**
   * Render the metric-backed quota line even when the primary metric is
   * broken down. Most breakdown charts intentionally suppress aggregate quota
   * overlays, so this is opt-in for charts where one shared quota applies to
   * every displayed breakdown series.
   */
  showQuotaWithBreakdown?: boolean;
  /** @see ConstantBandConfig */
  constantBand?: ConstantBandConfig;
};

export type AreaChartConfig = {
  chartType: ChartType.Area;
};

export type DurationSplineChartConfig = {
  chartType: ChartType.DurationSpline;
  hideTotalSeriesInChart?: boolean;
};

export type DurationAreaChartConfig = {
  chartType: ChartType.DurationArea;
};

export type PieChartConfig = {
  chartType: ChartType.Pie;
  labelDataAsPercent?: boolean;
  tooltipDataAsPercent?: boolean;
};

type MultiMetricConfig = Omit<MetricConfig, 'overrides'> & {
  overrides: Omit<SpecOverride, 'breakdown' | 'granularity'>;
};

export type MultipleMetricSplineChartConfig = Omit<
  ChartConfigBase,
  'summarySpec' | 'metric' | 'overrides'
> & {
  chartType: ChartType.MultipleMetricSpline;
  metricsConfig: NonEmptyArray<MultiMetricConfig>;
  summarySpec?: never;
  /**
   * Plot every metric, however many, against the first metric's y-axis instead of one axis per
   * metric. Use it when the metrics' magnitudes should be compared, such as bytes in and bytes
   * out. Every metric must have the same unit; otherwise the chart keeps one axis per metric.
   */
  shareYAxis?: boolean;
};

type SingleMetricChartConfig = ChartConfigBase &
  (
    | BarChartConfig
    | ColumnChartConfig
    | SplineChartConfig
    | MapAndBarChartConfig
    | AreaChartConfig
    | DurationSplineChartConfig
    | DurationAreaChartConfig
    | PieChartConfig
  );

export type ChartConfig = MultipleMetricSplineChartConfig | SingleMetricChartConfig;

export const isMultiMetricChartConfig = (
  config: ChartConfig,
): config is MultipleMetricSplineChartConfig => {
  return config.chartType === ChartType.MultipleMetricSpline;
};
