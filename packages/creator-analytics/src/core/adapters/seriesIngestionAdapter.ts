import type {
  ChartSummaryProps,
  NonCategoricalSingleColumnSeries,
  SingleAreaSeries,
  SingleBarSeries,
  SingleLineSeries,
  SinglePieSeries,
} from '@rbx/analytics-ui';
import { OrderedChartColors, SeriesDataTypes } from '@rbx/analytics-ui';
import { DataStatus as AnalyticsDataStatus } from '@rbx/client-analytics-query-gateway/v1';
import type {
  AnalyticsQueryGatewayAPIBreakdownValue,
  AnalyticsQueryGatewayAPIDataPoint,
  AnalyticsQueryGatewayAPIQueryResult,
  AnalyticsQueryGatewayPeriodSummary,
} from '../client/gatewayClient';
import {
  CoreNumberContext,
  CoreNumberIcon,
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  generateCoreComputedMetricNumberFormattingSpec,
} from '../formatters/numberFormatters';
import {
  buildCoreDataStatusZones,
  priorCoreTimestamp,
  convertCoreDataStatusToChartSeriesType,
  getCoreComparisonChipSpec,
  getCoreComparisonChipTooltip,
  toAnalyticsUiComparisonChipProps,
} from '../formatters/timeAndStatusFormatters';
import { DEFAULT_ENTITY_MAPS } from '../host/AnalyticsHostProvider';
import {
  type AnalyticsHostEntityMaps,
  CoreChartSummaryType,
  NumericDataPointTransformerType,
  type TranslationDescriptor,
  type CoreCompoundSummaryType,
  type DimensionMetadata,
  type MetricMetadata,
  type PendingTranslationFormatter,
} from '../types/metadata';
import { AnalyticsGranularity, AnalyticsReservedDimensionValues } from '../types/protocol';
import { makeCoreBreakdownOrderingComparator } from '../utils/breakdownOrdering';
import {
  TOP_N_OTHER_BREAKDOWN_VALUE,
  buildCoreDimensionRenderer,
  type BuildCoreDimensionRendererOptions,
  type CoreRendererDependencies,
} from '../utils/dimensionRenderer';

const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';
const TOTAL_SERIES_BREAKDOWN_SENTINEL = 'Total';

export const CORE_MAX_PIE_CHART_SERIES = 9;
export const CORE_TIMESTAMP_PSEUDO_DIMENSION = '__pseudo_timestamp__';

export type CoreDataPointTuple = [number, number | null, (AnalyticsDataStatus | undefined)?];

export type CoreIngestedBreakdownValue = {
  readonly dimension: string;
  readonly value?: string;
  readonly displayValue?: string;
};

export type CoreIngestedSeries = {
  readonly id: string;
  readonly name: string;
  readonly isTotalSeries: boolean;
  readonly isComparisonSeries?: boolean;
  readonly breakdownValues: readonly CoreIngestedBreakdownValue[];
  readonly dataPoints: CoreDataPointTuple[];
};

const DEFAULT_RENDERER_OPTIONS: BuildCoreDimensionRendererOptions = {
  mapKey: (descriptor) => descriptor,
  formatRawText: (raw) => raw,
};

export const createCoreRendererDependencies = ({
  locale,
  translate,
  entityMaps = DEFAULT_ENTITY_MAPS,
}: {
  readonly locale: string;
  readonly translate: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string>>,
  ) => string;
  readonly entityMaps?: Partial<AnalyticsHostEntityMaps>;
}): CoreRendererDependencies => ({
  locale,
  translate: (key, args) => translate(key, args),
  translateHTML: (key, _tags, args) => translate(key, args),
  countryNamesMap: entityMaps.countryNamesMap ?? DEFAULT_ENTITY_MAPS.countryNamesMap,
  localesMap: entityMaps.localesMap ?? DEFAULT_ENTITY_MAPS.localesMap,
  thumbnailUrlsMap: entityMaps.thumbnailUrlsMap ?? DEFAULT_ENTITY_MAPS.thumbnailUrlsMap,
  universeNamesMap: entityMaps.universeNamesMap ?? DEFAULT_ENTITY_MAPS.universeNamesMap,
  avatarItemNamesMap: entityMaps.avatarItemNamesMap ?? DEFAULT_ENTITY_MAPS.avatarItemNamesMap,
  announcementNamesMap: entityMaps.announcementNamesMap ?? DEFAULT_ENTITY_MAPS.announcementNamesMap,
  developerProductNamesMap:
    entityMaps.developerProductNamesMap ?? DEFAULT_ENTITY_MAPS.developerProductNamesMap,
});

const getScaleTransformer =
  (scaleFactor: number) =>
  (index: number, dataPoints: readonly CoreDataPointTuple[]): CoreDataPointTuple => {
    const [timestamp, value, status] = dataPoints[index];
    return [timestamp, value === null ? null : value * scaleFactor, status];
  };

export const CORE_NUMERIC_DATA_POINT_TRANSFORMERS: Readonly<
  Record<
    NumericDataPointTransformerType,
    (index: number, dataPoints: readonly CoreDataPointTuple[]) => CoreDataPointTuple
  >
> = {
  [NumericDataPointTransformerType.PercentageOfFirstPoint]: (index, dataPoints) => {
    const [, firstValue] = dataPoints[0];
    const [timestamp, value, status] = dataPoints[index];
    const nextValue = firstValue && value !== null ? value / firstValue : null;
    return [timestamp, nextValue, status];
  },
  [NumericDataPointTransformerType.ScaleBackBy100]: getScaleTransformer(1 / 100),
  [NumericDataPointTransformerType.ScaleBackBy60]: getScaleTransformer(1 / 60),
  [NumericDataPointTransformerType.ScaleBackBy3600]: getScaleTransformer(1 / 3600),
  [NumericDataPointTransformerType.ScaleBackBy1000]: getScaleTransformer(1 / 1000),
  [NumericDataPointTransformerType.ScaleBackBy1000000000]: getScaleTransformer(1 / 1_000_000_000),
};

export const applyCoreDataPointTransformer = (
  dataPoints: readonly CoreDataPointTuple[],
  transformerType: NumericDataPointTransformerType | undefined,
): CoreDataPointTuple[] => {
  if (!transformerType || dataPoints.length === 0) {
    return [...dataPoints];
  }
  const transformer = CORE_NUMERIC_DATA_POINT_TRANSFORMERS[transformerType];
  return dataPoints.map((_, index) => transformer(index, dataPoints));
};

export const coreBreakdownValuesKey = (
  breakdownValues: readonly CoreIngestedBreakdownValue[],
): string => breakdownValues.map((entry) => `${entry.dimension}:${entry.value ?? ''}`).join('|');

export const getCoreSingleDimensionBreakdownLabel = (
  breakdown: CoreIngestedBreakdownValue,
  dimensionMetadataById: Readonly<Record<string, DimensionMetadata | undefined>>,
  rendererDeps: CoreRendererDependencies,
  rendererOptions: BuildCoreDimensionRendererOptions = DEFAULT_RENDERER_OPTIONS,
): string => {
  const { translate } = rendererDeps;
  if (
    !breakdown.value ||
    breakdown.value === AnalyticsReservedDimensionValues.Unknown ||
    breakdown.value === AnalyticsReservedDimensionValues.NoValue
  ) {
    return translate({ key: 'Label.Unknown' });
  }
  if (breakdown.value === TOP_N_OTHER_BREAKDOWN_VALUE) {
    return translate({ key: 'Label.Other', namespace: ANALYTICS_NAMESPACE });
  }

  const dimMeta = dimensionMetadataById[breakdown.dimension];
  if (dimMeta) {
    const renderer = buildCoreDimensionRenderer(dimMeta, rendererOptions);
    return renderer.getBreakdownValueName(
      { value: breakdown.value, displayValue: breakdown.displayValue },
      rendererDeps,
    );
  }

  return breakdown.displayValue ?? breakdown.value;
};

export const getCoreBreakdownName = ({
  breakdownValues,
  totalSeriesLabel,
  dimensionMetadataById,
  rendererDeps,
  rendererOptions,
}: {
  readonly breakdownValues: readonly CoreIngestedBreakdownValue[];
  readonly totalSeriesLabel: string;
  readonly dimensionMetadataById: Readonly<Record<string, DimensionMetadata | undefined>>;
  readonly rendererDeps: CoreRendererDependencies;
  readonly rendererOptions?: BuildCoreDimensionRendererOptions;
}): string => {
  if (breakdownValues.length === 0) {
    return totalSeriesLabel;
  }
  const isTotalBreakdown = breakdownValues.every(
    (entry) => entry.value === TOTAL_SERIES_BREAKDOWN_SENTINEL,
  );
  if (isTotalBreakdown) {
    return totalSeriesLabel;
  }

  return breakdownValues
    .map((entry) =>
      getCoreSingleDimensionBreakdownLabel(
        entry,
        dimensionMetadataById,
        rendererDeps,
        rendererOptions,
      ),
    )
    .join(' / ');
};

const extractMetricDataPoints = (
  rawPoints: readonly AnalyticsQueryGatewayAPIDataPoint[] | undefined,
): CoreDataPointTuple[] =>
  (rawPoints ?? []).flatMap((point): CoreDataPointTuple[] => {
    const timestamp = point.time ? Date.parse(point.time) : Number.NaN;
    return Number.isFinite(timestamp)
      ? [[timestamp, typeof point.value === 'number' ? point.value : null, point.status]]
      : [];
  });

type IngestionWindow = { readonly startTime: Date; readonly endTime: Date };

// Build one grid from observed endpoints. Extending to the entire selection would
// invent data before launch or after the last published bucket.
const timestampGrid = (
  all: readonly CoreDataPointTuple[][],
  granularity?: AnalyticsGranularity,
  window?: IngestionWindow,
) => {
  // The execution window already includes the requested snap grain and any metadata lag.
  // Snapping it again at the display grain can include an extra week or month.
  const start = window?.startTime.getTime();
  const end = window?.endTime.getTime();
  const times = [...new Set(all.flatMap((points) => points.map(([ts]) => ts)))]
    .filter(
      (ts) =>
        start === undefined ||
        end === undefined ||
        granularity === AnalyticsGranularity.None ||
        (ts >= start && ts <= end),
    )
    .sort((a, b) => a - b);
  if (!granularity || granularity === AnalyticsGranularity.None || times.length < 2) {
    return times;
  }
  const grid: number[] = [];
  for (let ts = times[times.length - 1]; ts >= times[0]; ts = priorCoreTimestamp(ts, granularity)) {
    grid.push(ts);
  }
  return grid.toReversed();
};

export const ingestCoreTimeSeries = ({
  result,
  metricMeta,
  granularity,
  window,
  padWithZero = metricMeta.fillMissingDatapoints !== false,
  breakdownDimensions = [],
  dimensionMetadataById,
  rendererDeps,
  rendererOptions,
}: {
  readonly result: AnalyticsQueryGatewayAPIQueryResult | undefined;
  readonly metricMeta: MetricMetadata;
  readonly granularity?: AnalyticsGranularity;
  readonly window?: IngestionWindow;
  readonly padWithZero?: boolean;
  readonly breakdownDimensions?: readonly string[];
  readonly dimensionMetadataById: Readonly<Record<string, DimensionMetadata | undefined>>;
  readonly rendererDeps: CoreRendererDependencies;
  readonly rendererOptions?: BuildCoreDimensionRendererOptions;
}): CoreIngestedSeries[] => {
  const values = result?.values;
  if (!values || values.length === 0) {
    return [];
  }

  const totalSeriesLabel = rendererDeps.translate(
    metricMeta.totalSeriesNameOverride ?? metricMeta.localizedName,
  );

  const parsed = values.map((v) => extractMetricDataPoints(v.dataPoints));
  const grid = timestampGrid(parsed, granularity, window);
  const ingested: CoreIngestedSeries[] = values.map((seriesEntry, idx) => {
    const rawBreakdowns: readonly AnalyticsQueryGatewayAPIBreakdownValue[] =
      seriesEntry.breakdownValue ?? [];
    const normalizedBreakdowns: CoreIngestedBreakdownValue[] = rawBreakdowns.map((b) => ({
      dimension: b.dimension ?? '',
      value: b.value,
      displayValue: b.displayValue,
    }));

    const isTotalSeries = normalizedBreakdowns.every(
      (b) => b.value === TOTAL_SERIES_BREAKDOWN_SENTINEL,
    );

    const name = isTotalSeries
      ? totalSeriesLabel
      : getCoreBreakdownName({
          breakdownValues: normalizedBreakdowns,
          totalSeriesLabel,
          dimensionMetadataById,
          rendererDeps,
          rendererOptions,
        });

    const byTime = new Map(parsed[idx].map((point) => [point[0], point]));
    const dataPoints = applyCoreDataPointTransformer(
      grid.map((ts) => byTime.get(ts) ?? [ts, padWithZero ? 0 : null, undefined]),
      metricMeta.dataPointTransformerType,
    );

    const key = isTotalSeries ? '__total__' : coreBreakdownValuesKey(normalizedBreakdowns);
    return {
      id: `${metricMeta.id}:${key}:${idx}`,
      name,
      isTotalSeries,
      breakdownValues: normalizedBreakdowns,
      dataPoints,
    };
  });

  if (breakdownDimensions.length > 0) {
    const comparator = makeCoreBreakdownOrderingComparator({
      items: ingested,
      dimensions: breakdownDimensions,
      resolveOrdering: (dim) => dimensionMetadataById[dim]?.breakdownOrdering ?? 'Unsorted',
      getAggregateValue: (item) =>
        summarizeCoreSeriesValue(item, { type: CoreChartSummaryType.Total }),
    });
    return [...ingested].sort(comparator);
  }

  return ingested;
};

export const ingestCoreComparisonSeries = ({
  mainSeries,
  comparisonResult,
  metricMeta,
  dimensionMetadataById,
  rendererDeps,
  rendererOptions,
  granularity,
  padWithZero,
  alignment = 'start',
  comparisonStartTimeMs,
  comparisonEndTimeMs,
}: {
  readonly mainSeries: readonly CoreIngestedSeries[];
  readonly comparisonResult: AnalyticsQueryGatewayAPIQueryResult | undefined;
  readonly metricMeta: MetricMetadata;
  readonly dimensionMetadataById: Readonly<Record<string, DimensionMetadata | undefined>>;
  readonly rendererDeps: CoreRendererDependencies;
  readonly rendererOptions?: BuildCoreDimensionRendererOptions;
  readonly granularity?: AnalyticsGranularity;
  readonly padWithZero?: boolean;
  readonly alignment?: 'start' | 'end';
  readonly mainStartTimeMs: number;
  readonly comparisonStartTimeMs: number;
  readonly comparisonEndTimeMs: number;
}): {
  readonly alignedForPlot: CoreIngestedSeries[];
  readonly rawComparison: CoreIngestedSeries[];
} => {
  const rawComparison = ingestCoreTimeSeries({
    result: comparisonResult,
    granularity,
    padWithZero,
    window: { startTime: new Date(comparisonStartTimeMs), endTime: new Date(comparisonEndTimeMs) },
    metricMeta,
    dimensionMetadataById,
    rendererDeps,
    rendererOptions,
  });

  if (rawComparison.length === 0 || mainSeries.length === 0) {
    return { alignedForPlot: [], rawComparison };
  }

  const timestamps = mainSeries[0].dataPoints.map(([ts]) => ts);
  const alignedForPlot = rawComparison.flatMap((series): CoreIngestedSeries[] => {
    if (!timestamps.length || series.dataPoints.length < timestamps.length) {
      return [];
    }
    const start = alignment === 'start' ? 0 : series.dataPoints.length - timestamps.length;
    return [
      {
        ...series,
        id: `${series.id}:comparison`,
        name: rendererDeps.translate(
          { key: 'Label.Comparison', namespace: ANALYTICS_NAMESPACE },
          { series: series.name },
        ),
        isComparisonSeries: true,
        dataPoints: timestamps.map((ts, i) => [
          ts,
          series.dataPoints[start + i][1],
          series.dataPoints[start + i][2],
        ]),
      },
    ];
  });

  return { alignedForPlot, rawComparison };
};

export const summarizeCoreSeriesValue = <TX = number, TVal extends number = number>(
  series: { readonly dataPoints: ReadonlyArray<readonly [TX, TVal | null, ...unknown[]]> },
  compoundType:
    | {
        readonly type: Exclude<
          CoreChartSummaryType,
          | typeof CoreChartSummaryType.SinglePoint
          | typeof CoreChartSummaryType.TopBreakdown
          | typeof CoreChartSummaryType.QuotaPercentageUsage
        >;
      }
    | {
        readonly type: typeof CoreChartSummaryType.SinglePoint;
        readonly selectedXValue: unknown;
      },
): number => {
  const { type } = compoundType;
  const total = series.dataPoints.reduce((sum, cur) => {
    return type === CoreChartSummaryType.TotalAbsoluteValue
      ? sum + Math.abs(cur[1] ?? 0)
      : sum + (cur[1] ?? 0);
  }, 0);

  switch (type) {
    case CoreChartSummaryType.Total:
    case CoreChartSummaryType.TotalAbsoluteValue:
      return total;
    case CoreChartSummaryType.Average: {
      const countNonNull = series.dataPoints.reduce(
        (count, cur) => count + (cur[1] === null ? 0 : 1),
        0,
      );
      return countNonNull ? total / countNonNull : 0;
    }
    case CoreChartSummaryType.SinglePoint:
      return series.dataPoints.find(([x]) => x === compoundType.selectedXValue)?.[1] ?? 0;
    case CoreChartSummaryType.GrowthRate: {
      if (series.dataPoints.length === 0) {
        return Number.NaN;
      }
      const firstValue = series.dataPoints[0][1] ?? 0;
      const lastValue = series.dataPoints[series.dataPoints.length - 1][1] ?? 0;
      return firstValue === 0 ? 0 : (lastValue - firstValue) / firstValue;
    }
    case CoreChartSummaryType.LastValue:
      return series.dataPoints.at(-1)?.[1] ?? 0;
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported summary type: ${String(exhaustiveCheck)}`);
    }
  }
};

const getAverageSummaryPendingLabel = (
  granularity: AnalyticsGranularity,
  tPendingTranslation: PendingTranslationFormatter | undefined,
): string | undefined => {
  if (!tPendingTranslation) {
    return undefined;
  }
  switch (granularity) {
    case AnalyticsGranularity.OneMinute:
      return tPendingTranslation(
        'Minute-by-minute average over selected period',
        'Label for an average calculated from one-minute data across the selected time range.',
        { key: 'Label.AverageMinuteDataSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    case AnalyticsGranularity.HalfHour:
      return tPendingTranslation(
        'Half-hourly average over selected period',
        'Label for an average calculated from half-hour data across the selected time range.',
        {
          key: 'Label.AverageHalfHourlyDataSelectedPeriod',
          namespace: 'CreatorDashboard.Analytics',
        },
      );
    case AnalyticsGranularity.OneHour:
      return tPendingTranslation(
        'Hourly average over selected period',
        'Label for an average calculated from hourly data across the selected time range.',
        { key: 'Label.AverageHourlyDataSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    case AnalyticsGranularity.OneDay:
      return tPendingTranslation(
        'Daily average over selected period',
        'Label for an average calculated from daily data across the selected time range.',
        { key: 'Label.AverageDailyDataSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    case AnalyticsGranularity.OneWeek:
      return tPendingTranslation(
        'Weekly average over selected period',
        'Label for an average calculated from weekly data across the selected time range.',
        { key: 'Label.AverageWeeklyDataSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    case AnalyticsGranularity.OneMonth:
      return tPendingTranslation(
        'Monthly average over selected period',
        'Label for an average calculated from monthly data across the selected time range.',
        { key: 'Label.AverageMonthlyDataSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    case AnalyticsGranularity.None:
      return tPendingTranslation(
        'Cumulative over selected period',
        'Label for a cumulative value calculated across the selected time range.',
        { key: 'Label.CumulativeSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
      );
    default: {
      const exhaustiveGran: never = granularity;
      throw new Error(`Unsupported granularity: ${String(exhaustiveGran)}`);
    }
  }
};

const getSummaryDescription = (
  summaryType: CoreChartSummaryType,
  granularity: AnalyticsGranularity,
  specificLabel: string | undefined,
  translate: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string | number>>,
  ) => string,
  tPendingTranslation?: PendingTranslationFormatter,
  periodSummaryMethod?: AnalyticsQueryGatewayPeriodSummary['method'],
): string => {
  if (specificLabel) {
    return specificLabel;
  }
  if (tPendingTranslation && periodSummaryMethod === 'WEIGHTED_AVERAGE') {
    return tPendingTranslation(
      'Average over selected period',
      'Label for a backend-computed weighted average over the selected time range.',
      { key: 'Label.AverageOverSelectedPeriod', namespace: 'CreatorDashboard.Analytics' },
    );
  }
  if (tPendingTranslation && periodSummaryMethod === 'AVERAGE_OF_DAILY_VALUES') {
    return tPendingTranslation(
      'Average of daily values',
      'Label for an arithmetic mean of daily values over the selected time range.',
      { key: 'Label.AverageOfDailyValues', namespace: 'CreatorDashboard.Analytics' },
    );
  }
  switch (summaryType) {
    case CoreChartSummaryType.Total:
    case CoreChartSummaryType.TotalAbsoluteValue:
      return translate({ key: 'Label.TotalSummaryItem', namespace: ANALYTICS_NAMESPACE });
    case CoreChartSummaryType.Average:
      return (
        getAverageSummaryPendingLabel(granularity, tPendingTranslation) ??
        translate({ key: 'Label.Average', namespace: ANALYTICS_NAMESPACE })
      );
    case CoreChartSummaryType.LastValue:
      return translate({ key: 'Label.LastValue', namespace: ANALYTICS_NAMESPACE });
    case CoreChartSummaryType.QuotaPercentageUsage:
      return translate({ key: 'Label.AverageQuotaUsage', namespace: ANALYTICS_NAMESPACE });
    case CoreChartSummaryType.GrowthRate:
    case CoreChartSummaryType.SinglePoint:
    case CoreChartSummaryType.TopBreakdown:
      return translate({ key: 'Label.Unknown' });
    default: {
      const exhaustiveCheck: never = summaryType;
      throw new Error(`Unsupported summary type: ${String(exhaustiveCheck)}`);
    }
  }
};

export const computeCoreChartSummarySpecs = ({
  series,
  comparisonSeries,
  metricMeta,
  granularity,
  summaryTypes,
  filter,
  startTime,
  endTime,
  comparisonStartTime,
  comparisonEndTime,
  periodSummary,
  comparisonPeriodSummary,
  locale,
  translate,
  tPendingTranslation,
  isLuobu = false,
  isFormula = false,
  numberContext = CoreNumberContext.ChartSummary,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly comparisonSeries?: readonly CoreIngestedSeries[];
  readonly metricMeta: MetricMetadata;
  readonly granularity: AnalyticsGranularity;
  readonly summaryTypes?: readonly CoreCompoundSummaryType[];
  readonly filter?: readonly { readonly dimension: string; readonly values: readonly string[] }[];
  readonly startTime?: Date;
  readonly endTime?: Date;
  readonly comparisonStartTime?: Date;
  readonly comparisonEndTime?: Date;
  readonly periodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
  readonly comparisonPeriodSummary?: AnalyticsQueryGatewayPeriodSummary | null;
  readonly locale: string;
  readonly translate: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string | number>>,
  ) => string;
  readonly tPendingTranslation?: PendingTranslationFormatter;
  readonly isLuobu?: boolean;
  readonly isFormula?: boolean;
  readonly numberContext?: CoreNumberContext;
}): Array<ChartSummaryProps & { key: string }> => {
  const effectiveSummaryTypes: readonly CoreCompoundSummaryType[] = summaryTypes ??
    metricMeta.defaultTotalSummaryTypes ?? [{ type: CoreChartSummaryType.Average }];

  const totalSeries =
    series.find((s) => s.isTotalSeries) ?? (series.length === 1 ? series[0] : undefined);
  if (!totalSeries && !periodSummary) {
    return [];
  }

  const comparisonTotal = comparisonSeries?.find((s) => s.isTotalSeries);
  const specs: Array<ChartSummaryProps & { key: string }> = [];

  effectiveSummaryTypes.forEach((compound, index) => {
    if (
      compound.type === CoreChartSummaryType.TopBreakdown ||
      compound.type === CoreChartSummaryType.QuotaPercentageUsage
    ) {
      return;
    }

    const useBackendPeriodSummary =
      Boolean(periodSummary) &&
      compound.type === CoreChartSummaryType.Average &&
      granularity !== AnalyticsGranularity.None;

    if (!totalSeries && !useBackendPeriodSummary) {
      return;
    }
    const numericValue =
      useBackendPeriodSummary && periodSummary
        ? periodSummary.value
        : totalSeries
          ? summarizeCoreSeriesValue(totalSeries, compound)
          : Number.NaN;

    const formattingSpec = isFormula
      ? generateCoreComputedMetricNumberFormattingSpec(numberContext, compound.type)
      : generateCoreMetricNumberFormattingSpec({
          metricMeta,
          context: numberContext,
          chartSummaryType: compound.type,
          filter,
          isLuobu,
        });

    const summaryValue = formatCoreNumberWithSpec(numericValue, formattingSpec, {
      locale,
      translate: (descriptor) => translate(descriptor),
    });

    const specificLabel = compound.specificLabel
      ? translate(compound.specificLabel.descriptor, compound.specificLabel.arguments)
      : undefined;

    const description = getSummaryDescription(
      compound.type,
      granularity,
      specificLabel,
      translate,
      tPendingTranslation,
      useBackendPeriodSummary ? periodSummary?.method : undefined,
    );

    const canShowComparison =
      !isFormula &&
      specs.length === 0 &&
      compound.type !== CoreChartSummaryType.GrowthRate &&
      Boolean(startTime && comparisonStartTime) &&
      (useBackendPeriodSummary ? Boolean(comparisonPeriodSummary) : Boolean(comparisonTotal));

    const previousValue = useBackendPeriodSummary
      ? (comparisonPeriodSummary?.value ?? null)
      : comparisonTotal
        ? summarizeCoreSeriesValue(comparisonTotal, compound)
        : null;

    const rawChipSpec =
      canShowComparison && startTime && comparisonStartTime
        ? getCoreComparisonChipSpec<{ readonly inRoundedComparisonChipContext?: boolean }>({
            isPositiveGood: metricMeta.isPositiveGood,
            current: numericValue,
            previous: previousValue,
            allowZeroCurrent: useBackendPeriodSummary,
            hasBackground: true,
            tooltip: getCoreComparisonChipTooltip({
              locale,
              translate,
              startDate: startTime,
              endDate: endTime,
              comparisonStartDate: comparisonStartTime,
              comparisonEndDate: comparisonEndTime,
            }),
          })
        : undefined;

    const comparisonChipSpec = rawChipSpec
      ? toAnalyticsUiComparisonChipProps(rawChipSpec, {
          locale,
          translate: (descriptor) => translate(descriptor),
        })
      : undefined;

    specs.push({
      key: `${metricMeta.id}:${compound.type}:${index}`,
      summaryValue,
      description,
      startSummaryIcon:
        formattingSpec.icon === CoreNumberIcon.Robux ? 'icon-filled-robux' : undefined,
      comparisonChipSpec,
    });
  });

  return specs;
};

export const adaptCoreSplineSeries = ({
  series,
  comparisonSeries = [],
  hasBreakdowns = false,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly comparisonSeries?: readonly CoreIngestedSeries[];
  readonly hasBreakdowns?: boolean;
}): Array<SingleLineSeries<number, number>> => {
  const visibleMain = hasBreakdowns ? series.filter((s) => !s.isTotalSeries) : series;
  const fallbackMain = visibleMain.length > 0 ? visibleMain : series;

  const mainLines: Array<SingleLineSeries<number, number>> = fallbackMain.map((s, idx) => {
    const rawZones = buildCoreDataStatusZones(s.dataPoints.map(([ts, , status]) => [ts, status]));
    const zones =
      rawZones.length > 0
        ? rawZones.map((zone) => ({
            start: zone.start,
            end: zone.end,
            type: convertCoreDataStatusToChartSeriesType(zone.status),
          }))
        : undefined;

    return {
      id: s.id,
      name: s.name,
      type: s.isTotalSeries && hasBreakdowns ? SeriesDataTypes.Total : SeriesDataTypes.Normal,
      color: OrderedChartColors[idx % OrderedChartColors.length],
      dataPoints: s.dataPoints.map(([ts, val]) => [ts, val]),
      zones,
    };
  });

  const visibleComparison = hasBreakdowns
    ? comparisonSeries.filter((s) => !s.isTotalSeries)
    : comparisonSeries.filter((s) => s.isTotalSeries);

  const comparisonLines: Array<SingleLineSeries<number, number>> = visibleComparison.map((s) => ({
    id: s.id,
    name: s.name,
    type: SeriesDataTypes.Comparison,
    dataPoints: s.dataPoints.map(([ts, val]) => [ts, val]),
  }));

  return [...mainLines, ...comparisonLines];
};

export const adaptCoreAreaSeries = ({
  series,
}: {
  readonly series: readonly CoreIngestedSeries[];
}): Array<SingleAreaSeries<number, number>> => {
  const breakdownOnly = series.filter((s) => !s.isTotalSeries);
  const target = breakdownOnly.length > 0 ? breakdownOnly : series;

  return target.map((s, idx) => ({
    id: s.id,
    name: s.name,
    type: s.isComparisonSeries
      ? SeriesDataTypes.Comparison
      : s.isTotalSeries
        ? SeriesDataTypes.Total
        : SeriesDataTypes.Normal,
    color: OrderedChartColors[idx % OrderedChartColors.length],
    dataPoints: s.dataPoints.map(([ts, val]) => [ts, val]),
  }));
};

export const parseDurationBucketNumber = (rawValue: string | undefined): number | null => {
  if (!rawValue) {
    return null;
  }
  const match = /^(?:\d+(?:\.\d+)?-)?(\d+(?:\.\d+)?)$/.exec(rawValue);
  return match ? Number(match[1]) : null;
};

/** Duration responses contain one gateway series per bucket, not one series per curve. */
export const ingestCoreDurationSeries = ({
  result,
  metricMeta,
  dimensionId,
  rendererDeps,
  dimensionMetadataById,
}: {
  readonly result: AnalyticsQueryGatewayAPIQueryResult | undefined;
  readonly metricMeta: MetricMetadata;
  readonly dimensionId: string | undefined;
  readonly rendererDeps: CoreRendererDependencies;
  readonly dimensionMetadataById: Readonly<Record<string, DimensionMetadata | undefined>>;
}): CoreIngestedSeries[] => {
  if (!dimensionId) {
    return [];
  }
  const groups = new Map<string, CoreIngestedSeries>();
  const totalSeriesLabel = rendererDeps.translate(
    metricMeta.totalSeriesNameOverride ?? metricMeta.localizedName,
  );
  for (const entry of result?.values ?? []) {
    const dimensions = entry.breakdownValue ?? [];
    const bucket = parseDurationBucketNumber(
      dimensions.find((d) => d.dimension === dimensionId)?.value,
    );
    if (bucket === null) {
      continue;
    }
    const breakdownValues = dimensions
      .flatMap((d) =>
        d.dimension && d.dimension !== dimensionId ? [{ ...d, dimension: d.dimension }] : [],
      )
      .sort((a, b) => a.dimension.localeCompare(b.dimension));
    const id = JSON.stringify(breakdownValues.map((d) => [d.dimension, d.value]));
    const group = groups.get(id) ?? {
      id,
      name: getCoreBreakdownName({
        breakdownValues,
        totalSeriesLabel,
        dimensionMetadataById,
        rendererDeps,
      }),
      breakdownValues,
      isTotalSeries: breakdownValues.every((d) => d.value === TOTAL_SERIES_BREAKDOWN_SENTINEL),
      dataPoints: [] as CoreDataPointTuple[],
    };
    const point = entry.dataPoints?.[0];
    group.dataPoints.push([
      bucket,
      typeof point?.value === 'number' ? point.value : null,
      point?.status,
    ]);
    groups.set(id, group);
  }
  return Array.from(groups.values(), (group) => ({
    ...group,
    dataPoints: applyCoreDataPointTransformer(
      group.dataPoints.sort((a, b) => a[0] - b[0]),
      metricMeta.dataPointTransformerType,
    ),
  }));
};

export const adaptCoreDurationSeries = ({
  series,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly seriesLabel?: string;
}): Array<SingleAreaSeries<number, number>> =>
  series.map((s, idx) => ({
    id: s.id,
    name: s.name,
    type: s.isComparisonSeries
      ? SeriesDataTypes.Comparison
      : s.isTotalSeries
        ? SeriesDataTypes.Total
        : SeriesDataTypes.Normal,
    color: OrderedChartColors[idx % OrderedChartColors.length],
    dataPoints: s.dataPoints.map(([x, y]) => [x, y]),
  }));

export const adaptCoreStackedColumnSeries = ({
  series,
}: {
  readonly series: readonly CoreIngestedSeries[];
}): Array<NonCategoricalSingleColumnSeries<number, number>> => {
  const breakdownOnly = series.filter((s) => !s.isTotalSeries);
  const target = breakdownOnly.length > 0 ? breakdownOnly : series;

  return target.map((s, idx) => {
    const projectionZones = buildCoreDataStatusZones(
      s.dataPoints.map(([ts, , status]) => [ts, status]),
    )
      .filter(
        (zone) =>
          zone.status === AnalyticsDataStatus.Projected ||
          zone.status === AnalyticsDataStatus.InProgress ||
          zone.status === AnalyticsDataStatus.NotMeaningful,
      )
      .map((zone) => ({
        start: zone.start,
        end: zone.end,
        type: SeriesDataTypes.Projection as const,
      }));

    return {
      id: s.id,
      name: s.name,
      type:
        s.isTotalSeries && breakdownOnly.length > 0
          ? SeriesDataTypes.Total
          : SeriesDataTypes.Normal,
      color: OrderedChartColors[idx % OrderedChartColors.length],
      dataPoints: s.dataPoints.map(([ts, val]) => [ts, val]),
      zones: projectionZones.length > 0 ? projectionZones : undefined,
    };
  });
};

export const adaptCoreHorizontalBarSeries = ({
  series,
  seriesLabel,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly seriesLabel: string;
}): {
  readonly orderedCategories: string[];
  readonly series: Array<SingleBarSeries<string, number>>;
} => {
  const breakdownSeries = series.filter((s) => !s.isTotalSeries);
  const target = breakdownSeries.length > 0 ? breakdownSeries : series;

  const entries = target.map((s) => ({
    category: s.name,
    value: summarizeCoreSeriesValue(s, { type: CoreChartSummaryType.Total }),
  }));

  entries.sort((a, b) => b.value - a.value);

  return {
    orderedCategories: entries.map((e) => e.category),
    series:
      entries.length > 0
        ? [
            {
              id: 'bar-series',
              name: seriesLabel,
              color: OrderedChartColors[0],
              dataPoints: entries.map((e) => [e.category, e.value]),
            },
          ]
        : [],
  };
};

export const adaptCorePieSeries = ({
  series,
  seriesLabel,
  otherSliceLabel,
  maxSlices = CORE_MAX_PIE_CHART_SERIES,
}: {
  readonly series: readonly CoreIngestedSeries[];
  readonly seriesLabel: string;
  readonly otherSliceLabel: string;
  readonly maxSlices?: number;
}): SinglePieSeries<string, number> => {
  const breakdownSeries = series.filter((s) => !s.isTotalSeries);
  const target = breakdownSeries.length > 0 ? breakdownSeries : series;

  const slices = target
    .map((s) => ({
      name: s.name,
      value: Math.max(0, summarizeCoreSeriesValue(s, { type: CoreChartSummaryType.Total })),
    }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  let finalSlices = slices;
  if (slices.length > maxSlices) {
    const kept: typeof slices = [];
    let otherSum = 0;
    for (const slice of slices) {
      if (slice.name !== otherSliceLabel && kept.length < maxSlices) {
        kept.push(slice);
      } else {
        otherSum += slice.value;
      }
    }
    finalSlices = [...kept, { name: otherSliceLabel, value: otherSum }].sort(
      (a, b) => b.value - a.value,
    );
  }

  return {
    id: 'pie-series',
    name: seriesLabel,
    dataPoints: finalSlices.map((slice) => [slice.name, slice.value]),
    dataPointColors: finalSlices.map(
      (_, idx) => OrderedChartColors[idx % OrderedChartColors.length],
    ),
  };
};
