import {
  type ChartColor,
  SeriesDataTypes,
  type LineRange,
  type SingleLineSeries,
  type TAnnotation,
} from '@rbx/analytics-ui';
import type { CoreIngestedSeries } from '../adapters/seriesIngestionAdapter';
import type { CoreQueryFilter } from '../client/gatewayClient';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  type NormalizedQuotaConfig,
  type TranslationDescriptor,
} from '../types/metadata';
import type { AnalyticsChartResource, AnalyticsGranularity } from '../types/protocol';

export type CoreConstantBandSpec = {
  readonly low: number;
  readonly high: number;
  readonly label: TranslationDescriptor;
};

export type CoreQuotaOverlaySpec =
  | {
      readonly type: 'Static';
      readonly value: number;
      readonly label: TranslationDescriptor;
      readonly color?: ChartColor;
      readonly hideLegend?: boolean;
      readonly showWithBreakdown?: boolean;
    }
  | {
      readonly type: 'Metric';
      readonly metricId: string;
      readonly label?: TranslationDescriptor;
      readonly showWithBreakdown?: boolean;
    };

export const toCoreQuotaOverlay = (
  config: NormalizedQuotaConfig | undefined,
): CoreQuotaOverlaySpec | undefined => {
  if (!config) {
    return undefined;
  }
  return config.type === 'Metric'
    ? { type: 'Metric', metricId: config.metric }
    : {
        type: 'Static',
        value: config.value,
        color: config.color,
        hideLegend: config.hideLegend,
        label: config.labelKey ?? {
          key: 'Label.TypeLegendQuota',
          namespace: ANALYTICS_TRANSLATION_NAMESPACE,
        },
      };
};

export type CoreBenchmarkRequest = {
  readonly filter?: readonly CoreQueryFilter[];
  readonly resource: AnalyticsChartResource;
  readonly metricId: string;
  readonly startTime: Date;
  readonly endTime: Date;
  readonly granularity: AnalyticsGranularity;
  readonly benchmarkType?: 'Genre' | 'Similarity';
  readonly percentiles?: readonly [number, number];
};

export type CoreBenchmarkBandPoint = {
  readonly timestampMs: number;
  readonly low: number;
  readonly high: number;
};

export type CoreBenchmarkSeriesPoint = readonly [timestampMs: number, value: number | null];

export type CoreBenchmarkResult = {
  readonly rangeBand?: {
    readonly label: string;
    readonly points: readonly CoreBenchmarkBandPoint[];
  };
  readonly lines?: readonly {
    readonly id: string;
    readonly name: string;
    readonly dataPoints: readonly CoreBenchmarkSeriesPoint[];
    readonly color?: ChartColor;
  }[];
};

export type CoreBenchmarkOverlaySpec = {
  readonly benchmarkMetricId?: string;
  readonly benchmarkType?: 'Genre' | 'Similarity';
  readonly percentiles?: readonly [number, number];
};

/**
 * Context passed to open/consumer-registered `CoreAnnotationSource` plugins.
 * Consumers can register new annotation sources on `<AnalyticsHostProvider>`
 * using any string `id` without modifying `@rbx/creator-analytics`.
 */
export type CoreAnnotationContext = {
  readonly resource: AnalyticsChartResource;
  readonly metricId: string;
  readonly startTime: Date;
  readonly endTime: Date;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly latestDataTimestamp?: Date;
};

export type CoreChartAnnotation = TAnnotation;

/** Keep the source instance stable while its implementation is unchanged so its cached results can be reused. */
export type CoreAnnotationSource = {
  readonly id: string;
  readonly isSupported?: (context: CoreAnnotationContext) => boolean;
  readonly getAnnotations: (
    context: CoreAnnotationContext,
    signal?: AbortSignal,
  ) => Promise<readonly CoreChartAnnotation[]> | readonly CoreChartAnnotation[];
};

export const buildCoreConstantBandRange = (
  timestampsMs: readonly number[],
  spec: CoreConstantBandSpec | undefined,
  translate: (descriptor: TranslationDescriptor) => string,
): LineRange<number, number, unknown> | undefined => {
  if (!spec || timestampsMs.length === 0 || spec.high <= 0) {
    return undefined;
  }
  const label = translate(spec.label);
  return {
    name: label,
    topDataPoints: timestampsMs.map((ts): [number, number] => [ts, spec.high]),
    bottomDataPoints: timestampsMs.map((ts): [number, number] => [ts, spec.low]),
    tags: timestampsMs.map((ts): [number, unknown] => [ts, label]),
  };
};

export const buildCoreBenchmarkRange = (
  band: NonNullable<CoreBenchmarkResult['rangeBand']> | undefined,
): LineRange<number, number, unknown> | undefined => {
  if (!band || band.points.length === 0) {
    return undefined;
  }
  return {
    name: band.label,
    topDataPoints: band.points.map((pt): [number, number] => [pt.timestampMs, pt.high]),
    bottomDataPoints: band.points.map((pt): [number, number] => [pt.timestampMs, pt.low]),
    tags: band.points.map((pt): [number, unknown] => [pt.timestampMs, band.label]),
  };
};

export const buildCoreStaticQuotaSeries = ({
  timestampsMs,
  value,
  label,
  color,
  hideLegend,
}: {
  readonly timestampsMs: readonly number[];
  readonly value: number;
  readonly label: string;
  readonly color?: ChartColor;
  readonly hideLegend?: boolean;
}): SingleLineSeries<number, number> | undefined => {
  if (timestampsMs.length === 0 || !Number.isFinite(value)) {
    return undefined;
  }
  return {
    id: 'core-quota-static',
    name: label,
    type: SeriesDataTypes.Quota,
    ...(color === undefined ? {} : { color }),
    ...(hideLegend ? { showInLegend: false } : {}),
    dataPoints: timestampsMs.map((ts): [number, number] => [ts, value]),
  };
};

export const buildCoreMetricQuotaSeries = ({
  quotaSeries,
  labelFallback,
}: {
  readonly quotaSeries: readonly CoreIngestedSeries[];
  readonly labelFallback: string;
}): SingleLineSeries<number, number> | undefined => {
  const target = quotaSeries.find((s) => s.isTotalSeries) ?? quotaSeries[0];
  if (!target || target.dataPoints.length === 0) {
    return undefined;
  }
  return {
    id: 'core-quota-metric',
    name: labelFallback || target.name,
    type: SeriesDataTypes.Quota,
    dataPoints: target.dataPoints.map(([ts, val]): [number, number | null] => [ts, val]),
  };
};
