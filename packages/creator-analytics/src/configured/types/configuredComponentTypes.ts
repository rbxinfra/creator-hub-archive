import type { ReactNode } from 'react';
import type { ChartStyleMode, SingleChartCardContainerProps } from '@rbx/analytics-ui';
import type {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2UIPseudoDimension,
  RAQIV2MetricGranularity,
  TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import type { CoreChartDataBundle } from '../../core/charts/AnalyticsChart';
import type { CoreQueryFilter } from '../../core/client/gatewayClient';
import type {
  CoreBenchmarkOverlaySpec,
  CoreChartAnnotation,
  CoreConstantBandSpec,
  CoreQuotaOverlaySpec,
} from '../../core/overlays/chartOverlays';
import type { CoreComputedMetricSpec } from '../../core/query/aceDagRunner';
import type {
  CoreCompoundSingleMetricSummaryType,
  CoreCompoundSummaryType,
  MetricMetadata,
  TranslationDescriptor,
} from '../../core/types/metadata';
import type { AnalyticsChartResource } from '../../core/types/protocol';
import type { CoreComparisonRangeSpec } from '../../core/utils/comparisonRange';
import type { ConfiguredExploreChartType } from '../display/configuredMetricDisplayConfig';
import type { ConfiguredNumericUIMetric } from '../resolvers/resolveMetricMetadata';

// Unlike a prepared core query, a configured entry also carries its display metadata.
export type ConfiguredComputedMetric = CoreComputedMetricSpec & {
  readonly metricMeta: MetricMetadata & { readonly valueType: 'Numeric' };
};
export type ConfiguredChartMetricLike = ConfiguredNumericUIMetric | ConfiguredComputedMetric;

/** Top-N pseudo-dimensions need the host's ranked-query and Other-series planner. */
type StandaloneChartDimension =
  | RAQIV2Dimension
  | RAQIV2UIPseudoDimension.PercentileType
  | RAQIV2UIPseudoDimension.AggregationType;

export type ConfiguredTimeSpec = {
  readonly startTime: Date;
  readonly endTime: Date;
  readonly rangeType: RAQIV2DateRangeType;
  readonly snapGranularity?: RAQIV2MetricGranularity;
};

export type ConfiguredContextFilter = {
  readonly dimension: StandaloneChartDimension;
  readonly values: readonly string[];
  readonly operation?: CoreQueryFilter['operation'];
};

export type ConfiguredChartContext = {
  readonly resource: AnalyticsChartResource;
  readonly timeSpec: ConfiguredTimeSpec;
  readonly granularity: RAQIV2MetricGranularity;
  readonly breakdown?: readonly StandaloneChartDimension[];
  readonly filter?: readonly ConfiguredContextFilter[];
  readonly limit?: number;
  readonly benchmarkPercentiles?: [number, number];
  readonly timeAxisBounds?: readonly [Date, Date] | 'disabled' | null;
};

export type ConfiguredSpecOverride<
  TFilter extends { readonly dimension: string; readonly values: readonly string[] } =
    CoreQueryFilter<TRAQIV2Dimension>,
  TDimension extends TRAQIV2Dimension = TRAQIV2Dimension,
> = {
  readonly filter?:
    | { readonly override: readonly TFilter[] }
    | { readonly intersect: readonly TFilter[] };
  readonly breakdown?:
    | { readonly override: readonly TDimension[]; readonly intersect?: never }
    | { readonly intersect: readonly TDimension[]; readonly override?: never };
  readonly granularity?: { readonly override: RAQIV2MetricGranularity };
  readonly timeSpec?: {
    readonly override: {
      readonly startTime?: Date;
      readonly endTime?: Date;
      readonly snapGranularity?: RAQIV2MetricGranularity;
    };
  };
  readonly limit?: { readonly override: number };
  readonly benchmarkPercentiles?: { readonly override: [number, number] };
};

export const computeConfiguredSpecOverride = <
  TSpec extends {
    readonly breakdown?: readonly TRAQIV2Dimension[];
    readonly filter?: readonly { readonly dimension: string; readonly values: readonly string[] }[];
    readonly granularity?: RAQIV2MetricGranularity;
    readonly timeSpec?: ConfiguredTimeSpec;
    readonly limit?: number;
    readonly benchmarkPercentiles?: [number, number];
  },
  TFilter extends { readonly dimension: string; readonly values: readonly string[] } = NonNullable<
    TSpec['filter']
  >[number],
>(
  spec: TSpec,
  specOverride?: Partial<ConfiguredSpecOverride<TFilter>>,
): TSpec => {
  if (!specOverride) {
    return spec;
  }

  let { filter, breakdown, timeSpec, granularity, limit, benchmarkPercentiles } = spec;

  if (specOverride.filter) {
    filter =
      'override' in specOverride.filter
        ? specOverride.filter.override
        : [...specOverride.filter.intersect, ...(spec.filter ?? [])];
  }

  if (specOverride.breakdown) {
    breakdown = specOverride.breakdown.override ?? [
      ...specOverride.breakdown.intersect,
      ...(spec.breakdown ?? []),
    ];
  }

  if (specOverride.granularity) {
    granularity = specOverride.granularity.override;
  }

  if (specOverride.timeSpec && timeSpec) {
    timeSpec = {
      ...timeSpec,
      ...specOverride.timeSpec.override,
    };
  }

  if (specOverride.limit) {
    limit = specOverride.limit.override;
  }

  if (specOverride.benchmarkPercentiles) {
    benchmarkPercentiles = specOverride.benchmarkPercentiles.override;
  }

  return {
    ...spec,
    ...(filter !== undefined && { filter }),
    ...(breakdown !== undefined && { breakdown }),
    ...(timeSpec !== undefined && { timeSpec }),
    ...(granularity !== undefined && { granularity }),
    ...(limit !== undefined && { limit }),
    ...(benchmarkPercentiles !== undefined && { benchmarkPercentiles }),
  };
};

export type ConfiguredChartConfigMetricEntry = {
  readonly metric: ConfiguredChartMetricLike;
  readonly overrides?: StandaloneChartOverride;
  readonly useSecondaryYAxis?: boolean;
};

type StandaloneChartOverride = ConfiguredSpecOverride<
  ConfiguredContextFilter,
  StandaloneChartDimension
>;
type SingleConfiguredMetric =
  | {
      readonly metric: ConfiguredChartMetricLike;
      readonly overrides?: StandaloneChartOverride;
      readonly metricsConfig?: never;
    }
  | {
      readonly metricsConfig: readonly [ConfiguredChartConfigMetricEntry];
      readonly metric?: never;
      readonly overrides?: never;
    };
type ConfiguredSplineOptions = {
  readonly constantBand?: CoreConstantBandSpec;
  readonly quotaOverlay?: CoreQuotaOverlaySpec;
  readonly enableConfiguredQuota?: boolean;
  readonly benchmarkOverlay?: CoreBenchmarkOverlaySpec;
  readonly annotations?: readonly CoreChartAnnotation[];
  readonly enabledAnnotationIds?: readonly string[];
};
type ConfiguredChartVariant =
  | (SingleConfiguredMetric & {
      readonly chartType?: typeof ConfiguredExploreChartType.Spline;
    } & ConfiguredSplineOptions)
  | (SingleConfiguredMetric & {
      readonly chartType: Exclude<
        ConfiguredExploreChartType,
        'spline' | 'multiple_metric_spline' | 'Table'
      >;
    } & { readonly [K in keyof ConfiguredSplineOptions]?: never })
  | ({
      readonly metricsConfig: readonly [
        ConfiguredChartConfigMetricEntry,
        ConfiguredChartConfigMetricEntry,
      ];
      readonly metric?: never;
      readonly overrides?: never;
      readonly chartType?: typeof ConfiguredExploreChartType.MultipleMetricSpline;
    } & ConfiguredSplineOptions);

export type ConfiguredChartConfig = ConfiguredChartVariant & {
  readonly type: 'Chart';
  readonly chartKey?: string;
  readonly titleKey?: TranslationDescriptor;
  readonly titleLabel?: string;
  readonly titleKeyByGranularity?: Readonly<
    Partial<Record<RAQIV2MetricGranularity, TranslationDescriptor>>
  >;
  readonly definitionTooltipKey?: TranslationDescriptor;
  readonly tooltipLabel?: string;
  readonly definitionTooltipKeyByGranularity?: Readonly<
    Partial<Record<RAQIV2MetricGranularity, TranslationDescriptor>>
  >;
  readonly summaryTypes?: readonly CoreCompoundSummaryType[];
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly chartStyleMode?: ChartStyleMode;
  readonly chartHeight?: number;
  readonly chartBanner?: SingleChartCardContainerProps['chartBanner'];
};

export type ConfiguredChartChromeRenderParams = {
  readonly chartElement: ReactNode;
  readonly bundle: CoreChartDataBundle;
  readonly defaultCard: ReactNode;
};

export type ConfiguredSummaryCardFallbackConfig = {
  readonly type: 'SummaryCard';
  readonly metric: ConfiguredNumericUIMetric;
  readonly overrides?: ConfiguredSpecOverride;
  readonly label?: string | TranslationDescriptor;
  readonly tooltip?: TranslationDescriptor;
  readonly fullWidth?: boolean;
} & (
  | {
      readonly cardType?: 'Metric';
      readonly summaryType?: CoreCompoundSingleMetricSummaryType;
      readonly truncateLabelWithTooltip?: boolean;
      readonly showComparisonChip?: boolean;
      readonly unavailableValue?: string;
    }
  | {
      readonly cardType: 'Item';
      readonly itemDimension: TRAQIV2Dimension;
      readonly summaryType?: CoreCompoundSingleMetricSummaryType;
      readonly getItemMetadata?: (
        itemId: string,
      ) => { readonly name: string; readonly thumbnailUrl?: string } | undefined;
    }
  | { readonly cardType: 'TopBreakdown'; readonly breakdownDimension: TRAQIV2Dimension }
);
