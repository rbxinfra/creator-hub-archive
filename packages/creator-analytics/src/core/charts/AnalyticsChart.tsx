import React, { type FC, type ReactNode, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  BarChart,
  ChartAbnormalStatus,
  ChartStyleMode,
  ColumnChart,
  LineChart,
  MapChart,
  OrderedChartColors,
  PieChart,
  SeriesDataTypes,
  SingleChartCardContainer,
  type LineRange,
  type SelectionCallback,
  type SingleChartCardContainerProps,
  type SingleLineSeries,
  type SingleMapSeries,
} from '@rbx/analytics-ui';
import { dateTimeFormatter } from '@rbx/core';
import {
  adaptCoreAreaSeries,
  adaptCoreDurationSeries,
  adaptCoreHorizontalBarSeries,
  adaptCorePieSeries,
  adaptCoreSplineSeries,
  adaptCoreStackedColumnSeries,
  computeCoreChartSummarySpecs,
  ingestCoreDurationSeries,
  ingestCoreComparisonSeries,
  ingestCoreTimeSeries,
  type CoreIngestedSeries,
} from '../adapters/seriesIngestionAdapter';
import type { CoreQueryFilter } from '../client/gatewayClient';
import {
  CoreNumberContext,
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  generateCoreComputedMetricNumberFormattingSpec,
  percentageCoreFormattingSpec,
} from '../formatters/numberFormatters';
import {
  buildCoreDataStatusZones,
  buildCoreYAxisConfig,
  convertCoreDataStatusToChartSeriesType,
  formatCoreTimestampLabel,
  toCoreDatetimeAxisType,
} from '../formatters/timeAndStatusFormatters';
import { useHostPendingTranslation, useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../host/useCoreChartPresentation';
import { SafeChildren } from '../layout/AnalyticsSurfaceLayout';
import {
  buildCoreBenchmarkRange,
  buildCoreConstantBandRange,
  buildCoreMetricQuotaSeries,
  buildCoreStaticQuotaSeries,
  toCoreQuotaOverlay,
  type CoreBenchmarkOverlaySpec,
  type CoreBenchmarkResult,
  type CoreChartAnnotation,
  type CoreConstantBandSpec,
  type CoreQuotaOverlaySpec,
} from '../overlays/chartOverlays';
import { useCoreComputedMetricQuery, type CoreComputedMetricSpec } from '../query/aceDagRunner';
import { coreChartQueryPolicy, RaqiV2QueryKeyRoot } from '../query/queryPolicy';
import { getQuerySourceId } from '../query/querySourceId';
import { useCoreAnalyticsQuery } from '../query/useCoreAnalyticsQuery';
import {
  useAnalyticsSurfaceState,
  useSurfaceQueryReadiness,
} from '../state/AnalyticsSurfaceStateScope';
import { resolveEffectiveMetricQuery } from '../state/effectiveMetricQuery';
import type { CoreCompoundSummaryType, DimensionMetadata, MetricMetadata } from '../types/metadata';
import type { AnalyticsChartResource, AnalyticsGranularity } from '../types/protocol';
import {
  getComparisonRange,
  type CoreComparisonRangeSpec,
  type CoreComparisonRangeTimeSpec,
} from '../utils/comparisonRange';
import { supportsCoreMetricDimension } from '../utils/metricVariant';
import { normalizeIntlLocale } from '../utils/normalizeIntlLocale';
import { normalizeQuotaConfig } from '../utils/quota';
import { deriveCoreChartAbnormalState, type CoreChartAbnormalState } from './chartAbnormalState';
import { useChartAnnotations } from './useChartAnnotations';

const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';
const DEFAULT_QUOTA_LABEL = { key: 'Label.TypeLegendQuota', namespace: ANALYTICS_NAMESPACE };
const EMPTY_STRING_LIST: readonly string[] = [];
const EMPTY_INGESTED_SERIES: readonly CoreIngestedSeries[] = [];

export const CoreAnalyticsChartType = {
  Spline: 'Spline',
  Area: 'Area',
  DurationSpline: 'DurationSpline',
  DurationArea: 'DurationArea',
  StackedColumn: 'StackedColumn',
  HorizontalBar: 'HorizontalBar',
  MapAndBar: 'MapAndBar',
  Pie: 'Pie',
  MultiMetricSpline: 'MultiMetricSpline',
} as const;
export type CoreAnalyticsChartType =
  (typeof CoreAnalyticsChartType)[keyof typeof CoreAnalyticsChartType];

type ChartActionContext = {
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly title: string;
  readonly chartType: CoreAnalyticsChartType;
  readonly breakdown: readonly string[];
  readonly limit?: number;
  readonly enabledAnnotationIds?: readonly string[];
  /** Original chart preset, never the layout node ID or generated tab key. */
  readonly chartKey?: string;
};

/** The displayed atomic metric and its resolved query, without a catalog lookup or another read. */
export type CoreChartActionsProps = ChartActionContext & {
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly series: readonly CoreIngestedSeries[];
  readonly isDownloadDisabled: boolean;
  readonly durationBucketKind?: DimensionMetadata['durationBucketKind'];
};

export type CoreAdditionalMetricSpec = {
  readonly metricMeta: MetricMetadata;
  readonly computedMetric?: CoreComputedMetricSpec;
  readonly timeSpec?: CoreComparisonRangeTimeSpec;
  readonly granularity?: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly limit?: number;
  readonly filter?: readonly CoreQueryFilter[];
  readonly useSecondaryYAxis?: boolean;
};

export type UseCoreChartDataParams = {
  readonly chartType?: CoreAnalyticsChartType;
  readonly numberContext?: CoreNumberContext;
  readonly preserveMissing?: boolean;
  readonly periodSummaryOnly?: boolean;
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly computedMetric?: CoreComputedMetricSpec;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryTypes?: readonly CoreCompoundSummaryType[];
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly enabled?: boolean;
};

export type CoreChartDataBundle = {
  readonly effectiveTimeSpec: CoreComparisonRangeTimeSpec;
  readonly series: readonly CoreIngestedSeries[];
  readonly alignedComparisonSeries: readonly CoreIngestedSeries[];
  readonly rawComparisonSeries: readonly CoreIngestedSeries[];
  readonly granularity: AnalyticsGranularity;
  readonly filter?: readonly CoreQueryFilter[];
  readonly durationBucketKind?: DimensionMetadata['durationBucketKind'];
  readonly chartSummarySpecs: ReturnType<typeof computeCoreChartSummarySpecs>;
  readonly abnormalState: CoreChartAbnormalState | undefined;
  readonly isDataLoading: boolean;
  readonly refresh: () => void;
};

export const resolveChartHeaderActions = ({
  ChartActions,
  headerActions,
  headerActionItems,
  bundle,
  tabKey,
  ...props
}: ChartActionContext &
  Pick<SingleChartCardContainerProps, 'headerActions' | 'headerActionItems'> & {
    readonly ChartActions?: React.ComponentType<CoreChartActionsProps>;
    readonly bundle: CoreChartDataBundle;
    readonly tabKey?: string;
  }): ReactNode => {
  if (
    headerActions !== undefined ||
    headerActionItems !== undefined ||
    !ChartActions ||
    props.chartType === CoreAnalyticsChartType.MultiMetricSpline
  ) {
    return headerActions;
  }
  // A previously inactive tab may have a period summary but no downloadable series yet.
  const isDownloadDisabled = Boolean(bundle.abnormalState) || !bundle.series.length;
  return (
    <ChartActions
      key={tabKey}
      {...props}
      timeSpec={bundle.effectiveTimeSpec}
      granularity={bundle.granularity}
      filter={bundle.filter}
      durationBucketKind={bundle.durationBucketKind}
      series={isDownloadDisabled ? EMPTY_INGESTED_SERIES : bundle.series}
      isDownloadDisabled={isDownloadDisabled}
    />
  );
};

export const useCoreChartData = ({
  chartType,
  numberContext,
  preserveMissing = false,
  periodSummaryOnly = false,
  resource,
  metricMeta,
  computedMetric,
  dimensionMetaById,
  timeSpec: selectedTimeSpec,
  granularity,
  breakdown = EMPTY_STRING_LIST,
  filter,
  limit,
  summaryTypes,
  fetchComparison,
  enabled = true,
}: UseCoreChartDataParams): CoreChartDataBundle => {
  const { locale, translate, rendererDeps, isLuobu } = useCoreChartPresentation();
  const effectivePendingTranslation = useHostPendingTranslation();
  const isDuration =
    chartType === CoreAnalyticsChartType.DurationArea ||
    chartType === CoreAnalyticsChartType.DurationSpline;
  const durationDimension = isDuration
    ? breakdown.find((d) => dimensionMetaById[d]?.isDurationBucket)
    : undefined;
  const durationBucketKind = durationDimension
    ? dimensionMetaById[durationDimension]?.durationBucketKind
    : undefined;
  const padWithZero =
    !preserveMissing && !computedMetric && metricMeta.fillMissingDatapoints !== false;
  const isFormula =
    computedMetric?.isFormula ?? computedMetric?.executionErrorSource === 'computed-metric';

  const requestedComparison = breakdown.some((dim) => dim !== durationDimension)
    ? undefined
    : fetchComparison;

  const atomicQueryResult = useCoreAnalyticsQuery({
    resource,
    metricMeta,
    dimensionMetaById,
    timeSpec: selectedTimeSpec,
    granularity,
    breakdown,
    filter,
    limit,
    fetchTotalSeries: true,
    fetchComparison: requestedComparison,
    comparisonRetentionDays: metricMeta.retentionDurationDays,
    fetchPeriodSummary: metricMeta.supportsPeriodSummary,
    periodSummaryOnly,
    fillMissingDatapoints: preserveMissing ? false : metricMeta.fillMissingDatapoints,
    enabled: enabled && !computedMetric,
  });

  const computedQueryResult = useCoreComputedMetricQuery({
    resource,
    computedMetric,
    dimensionMetaById,
    timeSpec: selectedTimeSpec,
    granularity,
    breakdown,
    filter,
    limit,
    fetchTotalSeries: true,
    fetchComparison: requestedComparison,
    comparisonRetentionDays: metricMeta.retentionDurationDays,
    enabled: enabled && Boolean(computedMetric),
  });

  const queryResult = computedMetric ? computedQueryResult : atomicQueryResult;
  const { effectiveTimeSpec: timeSpec, effectiveComparison: effectiveFetchComparison } =
    queryResult;

  const series = useMemo(
    () =>
      isDuration
        ? ingestCoreDurationSeries({
            result: queryResult.data?.response ?? undefined,
            metricMeta,
            dimensionId: durationDimension,
            dimensionMetadataById: dimensionMetaById,
            rendererDeps,
          })
        : ingestCoreTimeSeries({
            granularity,
            window: timeSpec,
            padWithZero,
            result: queryResult.data?.response ?? undefined,
            metricMeta,
            breakdownDimensions: breakdown,
            dimensionMetadataById: dimensionMetaById,
            rendererDeps,
          }),
    [
      breakdown,
      dimensionMetaById,
      metricMeta,
      queryResult.data?.response,
      rendererDeps,
      isDuration,
      durationDimension,
      granularity,
      timeSpec,
      padWithZero,
    ],
  );

  const comparisonWindow = useMemo(
    () =>
      effectiveFetchComparison
        ? getComparisonRange(
            timeSpec,
            effectiveFetchComparison.granularity,
            effectiveFetchComparison.relativeOffset,
            effectiveFetchComparison.customStartDate,
          )
        : undefined,
    [effectiveFetchComparison, timeSpec],
  );

  const { alignedForPlot: alignedComparisonSeries, rawComparison: rawComparisonSeries } =
    useMemo(() => {
      if (!effectiveFetchComparison || !comparisonWindow) {
        return { alignedForPlot: [], rawComparison: [] };
      }
      if (isDuration) {
        const rawComparison = ingestCoreDurationSeries({
          result: queryResult.data?.comparisonResponse,
          metricMeta,
          dimensionId: durationDimension,
          dimensionMetadataById: dimensionMetaById,
          rendererDeps,
        });
        return {
          alignedForPlot: rawComparison.map((s) => ({
            ...s,
            id: `${s.id}:comparison`,
            isComparisonSeries: true,
            name: translate(
              { key: 'Label.Comparison', namespace: ANALYTICS_NAMESPACE },
              { series: s.name },
            ),
          })),
          rawComparison,
        };
      }
      return ingestCoreComparisonSeries({
        mainSeries: series,
        comparisonResult: queryResult.data?.comparisonResponse,
        metricMeta,
        dimensionMetadataById: dimensionMetaById,
        rendererDeps,
        granularity,
        padWithZero,
        alignment:
          effectiveFetchComparison.relativeOffset || effectiveFetchComparison.customStartDate
            ? 'start'
            : 'end',
        mainStartTimeMs: timeSpec.startTime.getTime(),
        comparisonStartTimeMs: comparisonWindow.comparisonStartDate.getTime(),
        comparisonEndTimeMs: comparisonWindow.comparisonEndDate.getTime(),
      });
    }, [
      comparisonWindow,
      granularity,
      isDuration,
      durationDimension,
      translate,
      padWithZero,
      dimensionMetaById,
      effectiveFetchComparison,
      metricMeta,
      queryResult.data?.comparisonResponse,
      rendererDeps,
      series,
      timeSpec.startTime,
    ]);

  const hasNonEmptyPoints = useMemo(
    () =>
      (periodSummaryOnly && Boolean(queryResult.data?.periodSummary)) ||
      series.some((s) => s.dataPoints.some(([, val]) => val !== null)),
    [series, periodSummaryOnly, queryResult.data?.periodSummary],
  );

  const abnormalState = useMemo(
    () =>
      deriveCoreChartAbnormalState({
        state: {
          isDataLoading: queryResult.isDataLoading,
          isResponseFailed: queryResult.isResponseFailed,
          isUserForbidden: queryResult.isUserForbidden,
          error: queryResult.error,
        },
        hasNoData: !hasNonEmptyPoints,
        translate: (descriptor) => translate(descriptor),
        tPendingTranslation: effectivePendingTranslation,
      }),
    [
      effectivePendingTranslation,
      hasNonEmptyPoints,
      queryResult.error,
      queryResult.isDataLoading,
      queryResult.isResponseFailed,
      queryResult.isUserForbidden,
      translate,
    ],
  );

  const chartSummarySpecs = useMemo(
    () =>
      computeCoreChartSummarySpecs({
        isFormula,
        isLuobu,
        numberContext,
        series,
        comparisonSeries: rawComparisonSeries,
        metricMeta,
        granularity,
        summaryTypes,
        filter,
        startTime: timeSpec.startTime,
        endTime: timeSpec.endTime,
        comparisonStartTime: comparisonWindow?.comparisonStartDate,
        comparisonEndTime: comparisonWindow?.comparisonEndDate,
        periodSummary: queryResult.data?.periodSummary,
        comparisonPeriodSummary: queryResult.data?.comparisonPeriodSummary,
        locale,
        translate,
        tPendingTranslation: effectivePendingTranslation,
      }),
    [
      isFormula,
      isLuobu,
      numberContext,
      comparisonWindow?.comparisonEndDate,
      comparisonWindow?.comparisonStartDate,
      effectivePendingTranslation,
      filter,
      granularity,
      locale,
      metricMeta,
      queryResult.data?.comparisonPeriodSummary,
      queryResult.data?.periodSummary,
      rawComparisonSeries,
      series,
      summaryTypes,
      timeSpec.endTime,
      timeSpec.startTime,
      translate,
    ],
  );

  return useMemo(
    () => ({
      effectiveTimeSpec: timeSpec,
      series,
      granularity,
      filter,
      durationBucketKind,
      alignedComparisonSeries,
      rawComparisonSeries,
      chartSummarySpecs,
      abnormalState,
      isDataLoading: queryResult.isDataLoading,
      refresh: queryResult.refresh,
    }),
    [
      abnormalState,
      granularity,
      filter,
      durationBucketKind,
      alignedComparisonSeries,
      chartSummarySpecs,
      queryResult.isDataLoading,
      queryResult.refresh,
      rawComparisonSeries,
      series,
      timeSpec,
    ],
  );
};

export type AnalyticsChartBodyProps = {
  readonly durationBucketKind?: DimensionMetadata['durationBucketKind'];
  readonly isFormula?: boolean;
  readonly formatRangeTooltip?: (bounds: {
    readonly bottom: number;
    readonly top: number;
  }) => string;
  readonly chartType?: CoreAnalyticsChartType;
  readonly metricMeta: MetricMetadata;
  readonly secondaryMetricSeries?: {
    readonly metricMeta: MetricMetadata;
    readonly series: readonly CoreIngestedSeries[];
    readonly useSecondaryYAxis?: boolean;
  };
  readonly series: readonly CoreIngestedSeries[];
  readonly alignedComparisonSeries?: readonly CoreIngestedSeries[];
  readonly granularity: AnalyticsGranularity;
  readonly hasBreakdowns?: boolean;
  readonly breakdownDimensions?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly chartStyleMode?: ChartStyleMode;
  readonly height?: number;
  readonly onSelectChartRegion?: SelectionCallback<number> | null;
  readonly xAxisBounds?: [number, number];
  readonly showStartAndEndXAxisTickOnly?: boolean;
  readonly rangeOverlay?: LineRange<number, number, unknown>;
  readonly filterBreakdownsForRangeBenchmark?: boolean;
  readonly extraLineSeries?: readonly SingleLineSeries<number, number>[];
  readonly annotations?: readonly CoreChartAnnotation[];
};

const ChartBody: FC<AnalyticsChartBodyProps> = ({
  durationBucketKind,
  isFormula,
  formatRangeTooltip,
  chartType = CoreAnalyticsChartType.Spline,
  metricMeta,
  secondaryMetricSeries,
  series,
  alignedComparisonSeries = EMPTY_INGESTED_SERIES,
  granularity,
  breakdownDimensions = EMPTY_STRING_LIST,
  hasBreakdowns = breakdownDimensions.length > 0,
  filter,
  chartStyleMode = ChartStyleMode.Normal,
  height,
  onSelectChartRegion,
  xAxisBounds,
  showStartAndEndXAxisTickOnly,
  rangeOverlay,
  filterBreakdownsForRangeBenchmark = false,
  extraLineSeries,
  annotations,
}) => {
  const { locale, translate, isLuobu } = useCoreChartPresentation();
  const formatDuration = (x: number | string) => {
    if (typeof x !== 'number' || !durationBucketKind) {
      return String(x);
    }
    if (durationBucketKind === 'days') {
      return translate(
        { key: 'Description.DayNumber', namespace: ANALYTICS_NAMESPACE },
        { number: x },
      );
    }
    const seconds = Math.floor(durationBucketKind === 'minuteRange' ? x * 60 : x);
    const hours = Math.floor(seconds / 3600);
    return [
      ...(hours > 0 || durationBucketKind === 'minuteRange' ? [hours] : []),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  };
  const dataPointFormattingSpec = useMemo(
    () =>
      isFormula
        ? generateCoreComputedMetricNumberFormattingSpec(CoreNumberContext.DataPoint)
        : generateCoreMetricNumberFormattingSpec({
            isLuobu,
            metricMeta,
            context: CoreNumberContext.DataPoint,
            filter,
          }),
    [filter, metricMeta, isFormula, isLuobu],
  );

  const secondaryFormattingSpec = useMemo(
    () =>
      secondaryMetricSeries
        ? generateCoreMetricNumberFormattingSpec({
            isLuobu,
            metricMeta: secondaryMetricSeries.metricMeta,
            context: CoreNumberContext.DataPoint,
          })
        : undefined,
    [secondaryMetricSeries, isLuobu],
  );

  const formatPrimaryValue = useCallback(
    (value: number) =>
      formatCoreNumberWithSpec(value, dataPointFormattingSpec, { locale, translate }),
    [dataPointFormattingSpec, locale, translate],
  );

  const xAxisType = useMemo(() => toCoreDatetimeAxisType(granularity), [granularity]);
  const xAxisFormatter = useCallback(
    ({ value }: { value: string | number }) => {
      const numeric = typeof value === 'number' ? value : Number(value);
      return formatCoreTimestampLabel(numeric, granularity, locale, false);
    },
    [granularity, locale],
  );

  const formatTooltipX = useCallback(
    (x: number | string) => {
      const numeric = typeof x === 'number' ? x : Number(x);
      return formatCoreTimestampLabel(numeric, granularity, locale, true);
    },
    [granularity, locale],
  );
  // An event is an instant, even on a chart with daily or monthly buckets.
  const formatAnnotationTime = useCallback(
    (x: number | string) =>
      dateTimeFormatter(normalizeIntlLocale(locale)).getCustomDateTime(new Date(Number(x)), {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [locale],
  );

  const primaryYAxis = useMemo(
    () =>
      buildCoreYAxisConfig({
        isLuobu,
        isFormula,
        id: 'primary',
        metricMeta,
        locale,
        translate,
        filter,
      }),
    [filter, locale, metricMeta, translate, isLuobu, isFormula],
  );

  const yAxisConfigs = useMemo(() => {
    if (!secondaryMetricSeries?.useSecondaryYAxis) {
      return [primaryYAxis];
    }
    const secondaryYAxis = buildCoreYAxisConfig({
      isLuobu,
      id: 'secondary',
      metricMeta: secondaryMetricSeries.metricMeta,
      locale,
      translate,
    });
    return [primaryYAxis, secondaryYAxis];
  }, [locale, primaryYAxis, secondaryMetricSeries, translate, isLuobu]);

  const zoneLegendItemFormatter = useCallback(
    (type: SeriesDataTypes) => {
      if (type === SeriesDataTypes.Incomplete && metricMeta.dataStatusLegend?.incomplete) {
        return translate(metricMeta.dataStatusLegend.incomplete);
      }
      if (type === SeriesDataTypes.Normal && metricMeta.dataStatusLegend?.complete) {
        return translate(metricMeta.dataStatusLegend.complete);
      }
      if (type === SeriesDataTypes.Projection) {
        return translate({ key: 'Label.TypeLegendUnvalidated', namespace: ANALYTICS_NAMESPACE });
      }
      return type;
    },
    [metricMeta.dataStatusLegend, translate],
  );

  const seriesLabel = useMemo(
    () => translate(metricMeta.localizedName),
    [metricMeta.localizedName, translate],
  );

  switch (chartType) {
    case CoreAnalyticsChartType.Area: {
      const areaSeries = adaptCoreAreaSeries({ series });
      return (
        <AreaChart
          data={{ series: areaSeries }}
          xAxisType={xAxisType}
          xAxisFormatter={xAxisFormatter}
          yAxisConfig={primaryYAxis}
          chartStyleMode={chartStyleMode}
          height={height}
          tooltipFormatters={{
            formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
            formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
            formatXForPoint: formatTooltipX,
          }}
        />
      );
    }
    case CoreAnalyticsChartType.DurationSpline: {
      const durationSeries = adaptCoreDurationSeries({
        series: [...series, ...alignedComparisonSeries],
        seriesLabel,
      });
      return (
        <LineChart
          data={{
            series: durationSeries.map((s) => ({
              id: s.id,
              name: s.name,
              type: s.type,
              dataPoints: s.dataPoints,
            })),
          }}
          xAxisType={{ type: 'linear' }}
          xAxisFormatter={({ value }) => formatDuration(value)}
          yAxisConfigs={[primaryYAxis]}
          chartStyleMode={chartStyleMode}
          height={height}
          onSelectChartRegion={onSelectChartRegion ?? undefined}
          tooltipFormatters={{
            formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
            formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
            formatXForPoint: formatDuration,
          }}
        />
      );
    }
    case CoreAnalyticsChartType.DurationArea: {
      const durationSeries = adaptCoreDurationSeries({
        series: [...series, ...alignedComparisonSeries],
        seriesLabel,
      });
      return (
        <AreaChart
          data={{ series: durationSeries }}
          xAxisType={{ type: 'linear' }}
          xAxisFormatter={({ value }) => formatDuration(value)}
          yAxisConfig={primaryYAxis}
          chartStyleMode={chartStyleMode}
          height={height}
          onSelectChartRegion={onSelectChartRegion ?? undefined}
          tooltipFormatters={{
            formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
            formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
            formatXForPoint: formatDuration,
          }}
        />
      );
    }
    case CoreAnalyticsChartType.MapAndBar: {
      const barData = adaptCoreHorizontalBarSeries({ series, seriesLabel });
      const mapValueByCode = new Map<string, number>();
      const mapPoints: Array<[string, number]> = series
        .filter((s) => !s.isTotalSeries)
        .map((s) => {
          const code = (s.breakdownValues[0]?.value ?? s.id).toLowerCase();
          const total = s.dataPoints.reduce<number>((acc, [, v]) => acc + (v ?? 0), 0);
          mapValueByCode.set(code, total);
          return [code, total];
        });
      const singleMapSeries: SingleMapSeries<string, number> = {
        name: seriesLabel,
        dataPoints: mapPoints,
      };
      return (
        <div className='grid [grid-template-columns:repeat(12,minmax(0,1fr))] gap-medium width-full min-width-0'>
          <div className='[grid-column:span_12_/_span_12] medium:[grid-column:span_7_/_span_7] min-width-0'>
            <MapChart
              data={{
                singleSeries: singleMapSeries,
                colorAxisSplit: [],
              }}
              chartStyleMode={chartStyleMode}
              height={height}
              tooltipFormatter={({ hcKey, seriesName }) => {
                const val = mapValueByCode.get(hcKey) ?? 0;
                return `${seriesName} (${hcKey.toUpperCase()}): ${formatPrimaryValue(val)}`;
              }}
              legendLabelFormatter={({ from, to }) => {
                if (from !== undefined && to !== undefined) {
                  return `${formatPrimaryValue(from)} – ${formatPrimaryValue(to)}`;
                }
                return formatPrimaryValue(from ?? to ?? 0);
              }}
            />
          </div>
          <div className='[grid-column:span_12_/_span_12] medium:[grid-column:span_5_/_span_5] min-width-0'>
            <BarChart
              data={barData}
              chartStyleMode={chartStyleMode}
              height={height}
              tooltipFormatters={{
                formatSeriesKeyForPoint: ({ x }) => x,
                formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
              }}
            />
          </div>
        </div>
      );
    }
    case CoreAnalyticsChartType.StackedColumn: {
      const columnSeries = adaptCoreStackedColumnSeries({ series });
      return (
        <ColumnChart
          data={{ series: columnSeries }}
          xAxisType={xAxisType}
          xAxisFormatter={xAxisFormatter}
          yAxisConfig={primaryYAxis}
          zoneLegendItemFormatter={zoneLegendItemFormatter}
          chartStyleMode={chartStyleMode}
          height={height}
          tooltipFormatters={{
            formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
            formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
            formatXForPoint: formatTooltipX,
          }}
        />
      );
    }
    case CoreAnalyticsChartType.HorizontalBar: {
      const barData = adaptCoreHorizontalBarSeries({ series, seriesLabel });
      return (
        <BarChart
          data={barData}
          chartStyleMode={chartStyleMode}
          height={height}
          tooltipFormatters={{
            formatSeriesKeyForPoint: ({ x }) => x,
            formatSeriesValueForPoint: ({ y }) => formatPrimaryValue(y),
          }}
        />
      );
    }
    case CoreAnalyticsChartType.Pie: {
      // The separate total belongs to the headline, not the breakdown slices.
      // Fanout charts retain their metric-variant fallback, as in Creator Hub.
      const hasFanout =
        metricMeta.apiMapping.kind !== 'direct' &&
        breakdownDimensions.includes(metricMeta.apiMapping.dimension);
      const pieSeries = adaptCorePieSeries({
        series: hasBreakdowns && !hasFanout ? series.filter((s) => !s.isTotalSeries) : series,
        seriesLabel,
        otherSliceLabel: translate({ key: 'Label.Other', namespace: ANALYTICS_NAMESPACE }),
      });
      return (
        <PieChart
          data={{ series: pieSeries }}
          chartStyleMode={chartStyleMode}
          height={height}
          tooltipFormatters={{
            formatSeriesKeyForSlice: ({ sliceName }) => sliceName,
            formatSeriesValueForSlice: ({ sliceValue }) => formatPrimaryValue(sliceValue),
          }}
        />
      );
    }
    case CoreAnalyticsChartType.MultiMetricSpline:
    case CoreAnalyticsChartType.Spline: {
      const rawPrimaryLines = adaptCoreSplineSeries({
        series: filterBreakdownsForRangeBenchmark ? series.filter((s) => s.isTotalSeries) : series,
        comparisonSeries: alignedComparisonSeries,
        hasBreakdowns: !filterBreakdownsForRangeBenchmark && hasBreakdowns,
      }).map((line) => ({
        ...line,
        yAxisId: 'primary',
        connectNulls: !isFormula,
      }));

      const totalIdx = rawPrimaryLines.findIndex((l) => l.type === SeriesDataTypes.Total);
      const rangeTargetIdx = Math.max(totalIdx, 0);
      const primaryLines: Array<SingleLineSeries<number, number>> = rawPrimaryLines.map(
        (line, idx) =>
          rangeOverlay && idx === rangeTargetIdx ? { ...line, range: rangeOverlay } : line,
      );

      const secondaryLines: Array<SingleLineSeries<number, number>> =
        chartType === CoreAnalyticsChartType.MultiMetricSpline && secondaryMetricSeries
          ? secondaryMetricSeries.series.map((s, idx) => {
              const rawZones = buildCoreDataStatusZones(
                s.dataPoints.map(([ts, , status]) => [ts, status]),
              );
              return {
                id: `secondary:${s.id}`,
                name: s.name,
                type: SeriesDataTypes.Normal,
                yAxisId: secondaryMetricSeries.useSecondaryYAxis ? 'secondary' : 'primary',
                color: OrderedChartColors[(primaryLines.length + idx) % OrderedChartColors.length],
                dataPoints: s.dataPoints.map(([ts, val]) => [ts, val]),
                zones:
                  rawZones.length > 0
                    ? rawZones.map((z) => ({
                        start: z.start,
                        end: z.end,
                        type: convertCoreDataStatusToChartSeriesType(z.status),
                      }))
                    : undefined,
              };
            })
          : [];

      const overlayLines: Array<SingleLineSeries<number, number>> = extraLineSeries
        ? [...extraLineSeries]
        : [];

      return (
        <LineChart
          data={{ series: [...primaryLines, ...secondaryLines, ...overlayLines] }}
          xAxisType={xAxisType}
          xAxisFormatter={xAxisFormatter}
          xAxisTickPositions={showStartAndEndXAxisTickOnly && xAxisBounds ? xAxisBounds : undefined}
          xAxisBounds={xAxisBounds}
          yAxisConfigs={yAxisConfigs}
          annotations={annotations ? [...annotations] : undefined}
          formatXForAnnotationTooltip={formatAnnotationTime}
          zoneLegendItemFormatter={zoneLegendItemFormatter}
          chartStyleMode={chartStyleMode}
          height={height}
          onSelectChartRegion={onSelectChartRegion ?? undefined}
          tooltipFormatters={{
            formatRange: ({ bottom, top }) => ({
              rangeKey: rangeOverlay?.name ?? '',
              rangeValue:
                formatRangeTooltip?.({ bottom, top }) ??
                `${formatPrimaryValue(bottom)} – ${formatPrimaryValue(top)}`,
            }),
            formatSeriesKeyForPoint: ({ seriesName }) => seriesName,
            formatSeriesValueForPoint: ({ y, seriesId }) => {
              if (seriesId?.startsWith('secondary:') && secondaryFormattingSpec) {
                return formatCoreNumberWithSpec(y, secondaryFormattingSpec, {
                  locale,
                  translate,
                });
              }
              return formatPrimaryValue(y);
            },
            formatXForPoint: formatTooltipX,
          }}
        />
      );
    }
    default: {
      const exhaustiveCheck: never = chartType;
      throw new Error(`Unsupported chartType: ${String(exhaustiveCheck)}`);
    }
  }
};

export const AnalyticsChartBody = React.memo(ChartBody);

type BaseChartProps = {
  readonly chartKey?: string;
  readonly metricMetaById?: Readonly<Record<string, MetricMetadata>>;
  readonly resource: AnalyticsChartResource;
  readonly metricMeta: MetricMetadata;
  readonly computedMetric?: CoreComputedMetricSpec;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly summaryTypes?: readonly CoreCompoundSummaryType[];
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly titleOverride?: string;
  readonly tooltipOverride?: string;
  readonly subtitleLabel?: string;
  readonly chartControl?: ReactNode;
  readonly chartBanner?: SingleChartCardContainerProps['chartBanner'];
  readonly slots?: SingleChartCardContainerProps['slots'];
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly headerActions?: ReactNode;
  readonly footerContent?: ReactNode;
  readonly chartStyleMode?: ChartStyleMode;
  readonly height?: number;
  readonly renderWithoutPeripherals?: boolean;
  readonly renderCardChrome?: (params: {
    readonly chartElement: ReactNode;
    readonly bundle: CoreChartDataBundle;
    readonly defaultCard: ReactNode;
  }) => ReactNode;
  readonly onSelectChartRegion?: SelectionCallback<number> | null;
  readonly onBundleUpdated?: (bundle: CoreChartDataBundle) => void;
  readonly enabled?: boolean;
};

type SplineOverlays = {
  readonly constantBand?: CoreConstantBandSpec;
  /** Omit to use metric metadata; null explicitly disables its default quota. */
  readonly quotaOverlay?: CoreQuotaOverlaySpec | null;
  readonly benchmarkOverlay?: CoreBenchmarkOverlaySpec;
  readonly annotations?: readonly CoreChartAnnotation[];
  readonly enabledAnnotationIds?: readonly string[];
  readonly xAxisBounds?: [number, number];
  readonly showStartAndEndXAxisTickOnly?: boolean;
  readonly formatConstantBandTooltip?: AnalyticsChartBodyProps['formatRangeTooltip'];
};
type ChartVariant =
  | ({ readonly chartType?: 'Spline'; readonly secondaryMetricSpec?: never } & SplineOverlays)
  | ({
      readonly chartType: 'MultiMetricSpline';
      readonly secondaryMetricSpec: CoreAdditionalMetricSpec;
    } & SplineOverlays)
  | ({
      readonly chartType: Exclude<CoreAnalyticsChartType, 'Spline' | 'MultiMetricSpline'>;
      readonly secondaryMetricSpec?: never;
    } & { readonly [K in keyof SplineOverlays]?: never });
export type AnalyticsChartProps = BaseChartProps & ChartVariant;

export const AnalyticsChart: FC<AnalyticsChartProps> = ({
  chartKey,
  resource,
  metricMeta,
  computedMetric,
  secondaryMetricSpec,
  metricMetaById,
  formatConstantBandTooltip,
  dimensionMetaById,
  timeSpec,
  granularity,
  breakdown = EMPTY_STRING_LIST,
  filter,
  limit,
  chartType = CoreAnalyticsChartType.Spline,
  summaryTypes,
  fetchComparison,
  constantBand,
  quotaOverlay: explicitQuota,
  benchmarkOverlay,
  annotations: explicitAnnotations,
  enabledAnnotationIds,
  titleOverride,
  tooltipOverride,
  subtitleLabel,
  chartControl,
  chartBanner,
  slots,
  headerActionItems,
  headerActions,
  footerContent,
  chartStyleMode,
  height,
  renderWithoutPeripherals = false,
  renderCardChrome,
  onSelectChartRegion,
  xAxisBounds,
  showStartAndEndXAxisTickOnly,
  onBundleUpdated,
  enabled = true,
}) => {
  const host = useOptionalAnalyticsHost();
  const { translate, locale } = useCoreChartPresentation();
  const supportsOverlays =
    chartType === CoreAnalyticsChartType.Spline ||
    chartType === CoreAnalyticsChartType.MultiMetricSpline;
  const activeSecondary = supportsOverlays ? secondaryMetricSpec : undefined;
  const supportedFilters = useCallback(
    (target: MetricMetadata) =>
      filter?.filter((f) => supportsCoreMetricDimension(target, f.dimension)),
    [filter],
  );
  const secondaryFilter = useMemo(
    () =>
      activeSecondary?.filter ?? (activeSecondary && supportedFilters(activeSecondary.metricMeta)),
    [activeSecondary, supportedFilters],
  );
  const primaryData = useCoreChartData({
    resource,
    metricMeta,
    computedMetric,
    chartType,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown,
    filter,
    limit,
    summaryTypes,
    fetchComparison,
    enabled,
  });

  const secondaryData = useCoreChartData({
    resource,
    metricMeta: activeSecondary?.metricMeta ?? metricMeta,
    computedMetric: activeSecondary?.computedMetric,
    dimensionMetaById,
    timeSpec: activeSecondary?.timeSpec ?? timeSpec,
    granularity: activeSecondary?.granularity ?? granularity,
    breakdown: activeSecondary?.breakdown,
    limit: activeSecondary?.limit,
    filter: secondaryFilter,
    enabled: enabled && Boolean(activeSecondary),
  });

  const quotaOverlay = useMemo<CoreQuotaOverlaySpec | undefined>(() => {
    if (explicitQuota !== undefined) {
      return explicitQuota ?? undefined;
    }
    return toCoreQuotaOverlay(
      normalizeQuotaConfig({
        rawQuotaConfig: metricMeta.rawQuotaConfig,
        mapLabelKey: (label) => label,
        isChartableMetric: (id): id is string => metricMetaById?.[id]?.valueType === 'Numeric',
      }),
    );
  }, [explicitQuota, metricMeta.rawQuotaConfig, metricMetaById]);
  const quotaMetricMeta =
    quotaOverlay?.type === 'Metric' ? metricMetaById?.[quotaOverlay.metricId] : undefined;
  const quotaShouldRender =
    supportsOverlays &&
    Boolean(quotaOverlay) &&
    primaryData.series.length > 0 &&
    !primaryData.abnormalState &&
    (breakdown.length === 0 || Boolean(quotaOverlay?.showWithBreakdown));

  const quotaFilters = useMemo(
    () => quotaMetricMeta && supportedFilters(quotaMetricMeta),
    [quotaMetricMeta, supportedFilters],
  );
  const quotaMetricData = useCoreChartData({
    resource,
    metricMeta: quotaMetricMeta ?? metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity,
    breakdown: EMPTY_STRING_LIST,
    filter: quotaFilters,
    enabled: enabled && quotaShouldRender && quotaMetricMeta?.valueType === 'Numeric',
  });

  const overlayTime = primaryData.effectiveTimeSpec;
  const { isActive: overlaysReady, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled && !resource.isLoading && resource.id > 0,
  );
  const fetchBenchmarks = host?.fetchBenchmarks;
  const benchmarkEnabled = Boolean(
    !isWaitingForDates && supportsOverlays && benchmarkOverlay && fetchBenchmarks,
  );
  const benchmarkMetricId = benchmarkOverlay?.benchmarkMetricId ?? metricMeta.id;
  const benchmarkQuery = useQuery<CoreBenchmarkResult | null>({
    ...coreChartQueryPolicy,
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      'core-benchmark',
      host?.queryScopeKey ?? null,
      getQuerySourceId(fetchBenchmarks),
      resource.type,
      resource.id,
      benchmarkMetricId,
      filter,
      overlayTime.startTime.toISOString(),
      overlayTime.endTime.toISOString(),
      granularity,
      benchmarkOverlay?.benchmarkType ?? null,
      benchmarkOverlay?.percentiles ?? null,
    ],
    enabled: overlaysReady && benchmarkEnabled,
    queryFn: ({ signal }) =>
      fetchBenchmarks
        ? fetchBenchmarks(
            {
              resource,
              metricId: benchmarkMetricId,
              filter,
              startTime: overlayTime.startTime,
              endTime: overlayTime.endTime,
              granularity,
              benchmarkType: benchmarkOverlay?.benchmarkType,
              percentiles: benchmarkOverlay?.percentiles,
            },
            signal,
          )
        : Promise.resolve(null),
  });

  const timestampsMs = useMemo(() => {
    const seen = new Set<number>();
    for (const s of primaryData.series) {
      for (const [ts] of s.dataPoints) {
        seen.add(ts);
      }
    }
    return [...seen].sort((a, b) => a - b);
  }, [primaryData.series]);

  const pluginAnnotations = useChartAnnotations({
    resource,
    metricId: metricMeta.id,
    bundle: primaryData,
    breakdown,
    enabledAnnotationIds: supportsOverlays ? enabledAnnotationIds : undefined,
    enabled,
  });

  const mergedAnnotations = useMemo(() => {
    if (!explicitAnnotations?.length) {
      return pluginAnnotations;
    }
    return [
      ...(pluginAnnotations ?? []),
      ...explicitAnnotations.map((a) => ({ ...a, id: JSON.stringify([a.id]) })),
    ];
  }, [explicitAnnotations, pluginAnnotations]);

  const benchmarkRange = useMemo(
    () => (benchmarkEnabled ? buildCoreBenchmarkRange(benchmarkQuery.data?.rangeBand) : undefined),
    [benchmarkEnabled, benchmarkQuery.data?.rangeBand],
  );
  const constantBandRange = useMemo(
    () => buildCoreConstantBandRange(timestampsMs, constantBand, translate),
    [constantBand, timestampsMs, translate],
  );
  const effectiveRangeOverlay = benchmarkRange ?? constantBandRange;
  const hasActiveBenchmarks =
    Boolean(benchmarkRange) || (benchmarkEnabled && Boolean(benchmarkQuery.data?.lines?.length));

  const extraLineSeries = useMemo(() => {
    const out: SingleLineSeries<number, number>[] = [];
    if (quotaShouldRender && quotaOverlay) {
      const quotaLine =
        quotaOverlay.type === 'Static'
          ? buildCoreStaticQuotaSeries({
              timestampsMs,
              value: quotaOverlay.value,
              label: translate(quotaOverlay.label),
              color: quotaOverlay.color,
              hideLegend: quotaOverlay.hideLegend,
            })
          : quotaMetricMeta?.valueType === 'Numeric' &&
            buildCoreMetricQuotaSeries({
              quotaSeries: quotaMetricData.series,
              labelFallback: translate(quotaOverlay.label ?? DEFAULT_QUOTA_LABEL),
            });
      if (quotaLine) {
        out.push(quotaLine);
      }
    }
    if (benchmarkEnabled && benchmarkQuery.data?.lines) {
      for (const bLine of benchmarkQuery.data.lines) {
        out.push({
          id: `benchmark:${bLine.id}`,
          name: bLine.name,
          type: SeriesDataTypes.Benchmark,
          color: bLine.color,
          dataPoints: bLine.dataPoints.map(([ts, val]): [number, number | null] => [ts, val]),
        });
      }
    }
    return out.length > 0 ? out : undefined;
  }, [
    benchmarkQuery.data,
    benchmarkEnabled,
    quotaMetricData.series,
    quotaMetricMeta,
    quotaOverlay,
    quotaShouldRender,
    timestampsMs,
    translate,
  ]);

  const titleLabel = titleOverride ?? translate(metricMeta.localizedName);
  const titleTooltipLabel = tooltipOverride ?? translate(metricMeta.localizedDescription);

  const combinedSummarySpecs = useMemo(() => {
    const specs = [
      ...primaryData.chartSummarySpecs,
      ...(activeSecondary ? secondaryData.chartSummarySpecs : []),
    ];
    if (
      !(summaryTypes ?? metricMeta.defaultTotalSummaryTypes)?.some(
        (s) => s.type === 'QuotaPercentageUsage',
      )
    ) {
      return specs;
    }
    const primary = primaryData.series.find((s) => s.isTotalSeries);
    const quota = extraLineSeries?.find((s) => s.type === SeriesDataTypes.Quota);
    if (!primary || !quota) {
      return specs;
    }
    const quotas = new Map(quota.dataPoints.map(([ts, value]) => [ts, value]));
    const ratios = primary.dataPoints.flatMap(([ts, value]) => {
      const quotaValue = quotas.get(ts);
      return value !== null && quotaValue ? [value / quotaValue] : [];
    });
    const usage = ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : 0;
    return [
      ...specs,
      {
        key: `${metricMeta.id}:quota`,
        description: translate({ key: 'Label.AverageQuotaUsage', namespace: ANALYTICS_NAMESPACE }),
        summaryValue: formatCoreNumberWithSpec(usage, percentageCoreFormattingSpec, {
          locale,
          translate,
        }),
      },
    ];
  }, [
    activeSecondary,
    extraLineSeries,
    locale,
    metricMeta,
    primaryData,
    secondaryData.chartSummarySpecs,
    summaryTypes,
    translate,
  ]);
  const secondaryMetricSeries = useMemo(
    () =>
      activeSecondary && {
        metricMeta: activeSecondary.metricMeta,
        series: secondaryData.series,
        useSecondaryYAxis: activeSecondary.useSecondaryYAxis ?? true,
      },
    [activeSecondary, secondaryData.series],
  );

  React.useEffect(() => {
    onBundleUpdated?.(primaryData);
  }, [onBundleUpdated, primaryData]);

  const bodyElement = (
    <AnalyticsChartBody
      chartType={activeSecondary ? CoreAnalyticsChartType.MultiMetricSpline : chartType}
      metricMeta={metricMeta}
      secondaryMetricSeries={secondaryMetricSeries}
      isFormula={
        computedMetric?.isFormula ?? computedMetric?.executionErrorSource === 'computed-metric'
      }
      durationBucketKind={primaryData.durationBucketKind}
      formatRangeTooltip={benchmarkRange ? undefined : formatConstantBandTooltip}
      series={primaryData.series}
      alignedComparisonSeries={
        hasActiveBenchmarks || extraLineSeries?.some((s) => s.type === SeriesDataTypes.Quota)
          ? EMPTY_INGESTED_SERIES
          : primaryData.alignedComparisonSeries
      }
      granularity={granularity}
      breakdownDimensions={breakdown}
      filter={filter}
      chartStyleMode={chartStyleMode}
      height={height}
      onSelectChartRegion={onSelectChartRegion}
      xAxisBounds={xAxisBounds}
      showStartAndEndXAxisTickOnly={showStartAndEndXAxisTickOnly}
      rangeOverlay={effectiveRangeOverlay}
      filterBreakdownsForRangeBenchmark={Boolean(benchmarkRange)}
      extraLineSeries={extraLineSeries}
      annotations={mergedAnnotations}
    />
  );

  const effectiveAbnormalState = useMemo(() => {
    if (!activeSecondary) {
      return primaryData.abnormalState;
    }
    if (primaryData.isDataLoading || secondaryData.isDataLoading) {
      return { status: ChartAbnormalStatus.Loading };
    }
    if (
      secondaryData.abnormalState?.status === ChartAbnormalStatus.NoAccess ||
      secondaryData.abnormalState?.status === ChartAbnormalStatus.Error
    ) {
      return secondaryData.abnormalState;
    }
    if (
      primaryData.abnormalState?.status === ChartAbnormalStatus.NoData &&
      secondaryData.series.length > 0
    ) {
      return undefined;
    }
    return primaryData.abnormalState ?? secondaryData.abnormalState;
  }, [
    primaryData.abnormalState,
    primaryData.isDataLoading,
    secondaryData.abnormalState,
    secondaryData.isDataLoading,
    secondaryData.series.length,
    activeSecondary,
  ]);

  if (renderWithoutPeripherals) {
    return bodyElement;
  }

  const defaultCard = (
    <SingleChartCardContainer
      titleLabel={titleLabel}
      titleTooltipLabel={titleTooltipLabel}
      subtitleLabel={subtitleLabel}
      chartSummarySpecs={combinedSummarySpecs}
      chartControl={chartControl}
      chartBanner={chartBanner}
      slots={slots}
      headerActionItems={headerActionItems}
      headerActions={resolveChartHeaderActions({
        ChartActions: computedMetric ? undefined : host?.ChartActions,
        headerActions,
        headerActionItems,
        resource,
        metricMeta,
        dimensionMetaById,
        title: titleLabel,
        chartKey,
        chartType,
        breakdown,
        limit,
        enabledAnnotationIds,
        bundle: primaryData,
      })}
      footerContent={footerContent}
      abnormalState={effectiveAbnormalState}>
      {bodyElement}
    </SingleChartCardContainer>
  );

  if (renderCardChrome) {
    return (
      <SafeChildren>
        {renderCardChrome({ chartElement: bodyElement, bundle: primaryData, defaultCard })}
      </SafeChildren>
    );
  }

  return defaultCard;
};

export type AnalyticsSurfaceChartProps = ChartVariant &
  Omit<BaseChartProps, 'timeSpec' | 'granularity' | 'breakdown' | 'filter' | 'fetchComparison'> & {
    readonly additionalFilters?: readonly CoreQueryFilter[];
    readonly disableSurfaceBreakdown?: boolean;
    readonly fixedBreakdown?: readonly string[];
    readonly disableComparison?: boolean;
  };

export const AnalyticsSurfaceChart: FC<AnalyticsSurfaceChartProps> = ({
  metricMeta,
  additionalFilters,
  disableSurfaceBreakdown = false,
  fixedBreakdown,
  disableComparison = false,
  ...rest
}) => {
  const surface = useAnalyticsSurfaceState();

  const timeSpec: CoreComparisonRangeTimeSpec = useMemo(
    () => ({
      startTime: surface.startDate,
      endTime: surface.endDate,
      rangeType: surface.rangeType,
    }),
    [surface.endDate, surface.rangeType, surface.startDate],
  );

  const effective = useMemo(
    () =>
      resolveEffectiveMetricQuery(
        metricMeta,
        {
          timeSpec,
          granularity: surface.granularity,
          breakdown: surface.breakdown,
          filter: surface.queryFilters,
        },
        { additionalFilters, fixedBreakdown, disableSurfaceBreakdown },
      ),
    [
      metricMeta,
      timeSpec,
      surface.granularity,
      surface.breakdown,
      surface.queryFilters,
      additionalFilters,
      fixedBreakdown,
      disableSurfaceBreakdown,
    ],
  );
  const fetchComparison: CoreComparisonRangeSpec | undefined = useMemo(() => {
    if (disableComparison || !surface.comparison.enabled) {
      return undefined;
    }
    return {
      granularity: effective.granularity,
      relativeOffset: surface.comparison.relativeOffset,
      customStartDate: surface.comparison.customStartDate,
    };
  }, [
    disableComparison,
    effective.granularity,
    surface.comparison.customStartDate,
    surface.comparison.enabled,
    surface.comparison.relativeOffset,
  ]);

  return (
    <AnalyticsChart
      {...rest}
      metricMeta={metricMeta}
      {...effective}
      fetchComparison={fetchComparison}
    />
  );
};

export default AnalyticsChart;
