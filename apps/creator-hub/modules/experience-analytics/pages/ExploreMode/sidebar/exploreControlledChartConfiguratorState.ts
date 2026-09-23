import {
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { AnnotationType, type RAQIV2QueryFilter } from '@modules/clients/analytics';
import type { ChartConfiguratorChartType } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import { toSelectableBreakdownDimensions } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorDimensions';
import {
  type TChartConfiguratorMetrics,
  isChartConfiguratorMetric,
} from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import {
  buildControlledChartConfiguratorInitialState,
  type ControlledChartConfiguratorInitialState,
} from '@modules/experience-analytics-shared/chartConfigurator/controlledChartConfiguratorState';
import {
  deserializeBenchmarkType,
  deserializeComparisonCustomStartDate,
  deserializeComparisonOffset,
  deserializeOverlayParam,
  serializeBenchmarkType,
  serializeComparisonCustomStartDate,
  serializeComparisonOffset,
  serializeOverlayParam,
  type ComparisonCustomStartDateValue,
  type ComparisonOffsetValue,
} from '@modules/experience-analytics-shared/chartConfigurator/overlayUrlParams';
import { isComputedMetricAllowedForChartConfigurator } from '@modules/experience-analytics-shared/chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import {
  SmoothingOptionValue,
  type SmoothingOption,
} from '@modules/experience-analytics-shared/chartConfigurator/smoothingOptions';
import type { OverlayOption } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorOverlaysControl';
import {
  MAX_TABLE_METRIC_COLUMNS,
  type AnalyticsTableMetricColumn,
} from '@modules/experience-analytics-shared/components/RAQIV2/table/AnalyticsTableMetricColumn';
import {
  getAnnotationOptionsFromAnnotationTypes,
  getAnnotationTypesFromAnnotationOptions,
  type AnnotationOptions,
} from '@modules/experience-analytics-shared/constants/annotationConfig';
import {
  QueryParamGranularity,
  uiGranularityToQueryGranularity,
} from '@modules/experience-analytics-shared/context/AnalyticsCurrentGranularityProvider';
import resolveExploreModeQueryState, {
  L7_SMOOTHING_QUERY_VALUE,
} from '@modules/experience-analytics-shared/exploreMode/resolveExploreModeQueryState';
import type { BenchmarkOverlayType } from '@modules/experience-analytics-shared/hooks/useAnalyticsBenchmarks';
import {
  getUIMetricFromAtomicMetricLike,
  type ComputedMetric,
} from '@modules/experience-analytics-shared/types/ComputedMetric';
import {
  deserializeComputedMetricFromQueryParam,
  serializeComputedMetricToQueryParam,
} from '@modules/experience-analytics-shared/types/ComputedMetricQueryParam';
import type { OverlayType } from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import {
  compressQueryParamPayload,
  decompressQueryParamPayload,
} from '@modules/experience-analytics-shared/utils/compressedQueryParam';
import { splitMetricVariantFromBreakdown } from '@modules/experience-analytics-shared/utils/metricVariant';
import type { TUIGranularity } from '@modules/experience-analytics-shared/utils/seriesGranularities';
import { isValidArrayEnumValue, isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

type QueryParamValue = string | string[] | null | undefined;
export const ExploreCustomEventNameQueryKey = `filter_${RAQIV2Dimension.CustomEventName}` as const;
export const ExploreCustomEventAggregationTypeQueryKey =
  `filter_${RAQIV2UIPseudoDimension.AggregationType}` as const;
export const ExploreL7SmoothingQueryKey = AnalyticsQueryParams.Smoothing;

type ExploreControlledCoreUrlParamKey =
  | AnalyticsQueryParams.MinTime
  | AnalyticsQueryParams.MaxTime
  | AnalyticsQueryParams.RangeType
  | AnalyticsQueryParams.Metric
  | AnalyticsQueryParams.ComputedMetric
  | AnalyticsQueryParams.ChartType
  | AnalyticsQueryParams.Granularity
  | AnalyticsQueryParams.Breakdown
  | AnalyticsQueryParams.Overlays
  | AnalyticsQueryParams.OverlayBenchmarkType
  | AnalyticsQueryParams.OverlayComparisonOffset
  | AnalyticsQueryParams.OverlayComparisonCustomStartTime
  | AnalyticsQueryParams.TableMetric
  | AnalyticsQueryParams.TableMetricFilters
  | AnalyticsQueryParams.TableColumnsV1
  | AnalyticsQueryParams.Annotation
  | AnalyticsQueryParams.FilterAnnotation
  | AnalyticsQueryParams.Preset
  | AnalyticsQueryParams.Referrer
  | typeof ExploreCustomEventNameQueryKey
  | typeof ExploreCustomEventAggregationTypeQueryKey
  | typeof ExploreL7SmoothingQueryKey;

export type ExploreControlledCoreUrlInput = {
  readonly queryMetric: QueryParamValue;
  readonly queryComputedMetric: QueryParamValue;
  readonly queryChartType: QueryParamValue;
  readonly queryGranularity: QueryParamValue;
  readonly queryBreakdown: QueryParamValue;
  readonly queryL7Smoothing?: QueryParamValue;
  readonly queryTableColumnsV1?: QueryParamValue;
  readonly queryTableMetric?: QueryParamValue;
  readonly queryTableMetricFilters?: QueryParamValue;
  readonly allowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly availableChartTypes: readonly ChartConfiguratorChartType[];
  readonly defaultGranularity?: TUIGranularity;
  readonly isMetricVariantChartStateEnabled?: boolean;
};

export type ExploreControlledPageStateInput = {
  readonly metric: TChartConfiguratorMetrics | null;
  readonly computedMetric: ComputedMetric | null;
  readonly chartType: ChartConfiguratorChartType | null;
  readonly granularity: TUIGranularity;
  readonly breakdown: readonly TRAQIV2Dimension[];
  readonly l7Smoothing?: boolean;
};

export type ExploreControlledConfiguratorSeed = {
  readonly initialState: ControlledChartConfiguratorInitialState;
  readonly seedKey: string;
  readonly isOperationsToggleOn: boolean;
  readonly cleanupQueryParams: ExploreModeQueryCleanup | null;
};

type ExploreModeQueryCleanup = Partial<
  Record<
    | AnalyticsQueryParams.Metric
    | AnalyticsQueryParams.ComputedMetric
    | AnalyticsQueryParams.Smoothing,
    string | null
  >
>;

export type ExploreControlledOverlayUrlInput = {
  readonly queryOverlays: QueryParamValue;
  readonly queryBenchmarkType: QueryParamValue;
  readonly queryComparisonOffset: QueryParamValue;
  readonly queryComparisonCustomStartTime: QueryParamValue;
};

export type ExploreControlledOverlayState = {
  readonly overlayOption: OverlayOption;
  readonly benchmarkType: BenchmarkOverlayType | null;
  readonly comparisonOffset: ComparisonOffsetValue;
  readonly comparisonCustomStartDate: ComparisonCustomStartDateValue;
};

export type ExploreControlledTableAdditionalColumnsUrlInput = {
  readonly queryTableMetric: QueryParamValue;
  readonly queryTableMetricFilters: QueryParamValue;
  readonly availableMetrics: readonly TChartConfiguratorMetrics[];
};

export type ExploreControlledTableColumnsUrlInput = {
  readonly queryTableColumnsV1: QueryParamValue;
  readonly availableMetrics: readonly TChartConfiguratorMetrics[];
};

type SerializedExploreTableColumnV1 =
  | {
      readonly key: string;
      readonly type: 'metric';
      readonly metric: TChartConfiguratorMetrics;
      readonly filters?: readonly RAQIV2QueryFilter[];
    }
  | {
      readonly key: string;
      readonly type: 'formula';
      readonly metric: string;
    };

const CompressedExploreTableColumnsV1Prefix = 'tc1.';
const MaxExploreTableColumnsQueryParamLength = 32_768;
const MaxDecompressedExploreTableColumnsPayloadLength = 65_536;

export type ExploreControlledAnnotationsUrlInput = {
  readonly queryAnnotation: QueryParamValue;
  readonly queryFilterAnnotation: QueryParamValue;
};

export type ExploreControlledSourceUrlInput = {
  readonly queryMetric: QueryParamValue;
  readonly queryCustomEventName: QueryParamValue;
};

export type ExploreControlledSourceUrlState = {
  readonly isCustomEventsMode: boolean;
};

export type ExploreControlledCoreUrlParams = Partial<
  Record<ExploreControlledCoreUrlParamKey, string | string[] | number | boolean | null | undefined>
>;

export const serializeExploreLaunchIntentCleanupParams = (): Pick<
  ExploreControlledCoreUrlParams,
  AnalyticsQueryParams.Preset | AnalyticsQueryParams.Referrer
> => ({
  [AnalyticsQueryParams.Preset]: null,
  [AnalyticsQueryParams.Referrer]: null,
});

const queryGranularityToUiGranularity: Record<QueryParamGranularity, TUIGranularity> = {
  [QueryParamGranularity.Monthly]: RAQIV2MetricGranularity.OneMonth,
  [QueryParamGranularity.Weekly]: RAQIV2MetricGranularity.OneWeek,
  [QueryParamGranularity.Daily]: RAQIV2MetricGranularity.OneDay,
  [QueryParamGranularity.Hourly]: RAQIV2MetricGranularity.OneHour,
  [QueryParamGranularity.ThirtyMinutely]: RAQIV2MetricGranularity.HalfHour,
  [QueryParamGranularity.Minutely]: RAQIV2MetricGranularity.OneMinute,
  [QueryParamGranularity.Cumulative]: RAQIV2MetricGranularity.None,
};

const isSupportedBreakdownDimension = (value: string): value is TRAQIV2Dimension =>
  isValidEnumValue(RAQIV2Dimension, value) || isValidEnumValue(RAQIV2UIPseudoDimension, value);

const overlayDiscriminantToOption: Record<OverlayType, OverlayOption> = {
  benchmark: 'benchmarks',
  comparison: 'period-over-period',
  quota: 'quota',
};

const overlayOptionToDiscriminant: Partial<Record<OverlayOption, OverlayType>> = {
  benchmarks: 'benchmark',
  'period-over-period': 'comparison',
  quota: 'quota',
};

const getFirstQueryString = (value: QueryParamValue): string | null => {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }
  return null;
};

const getQueryArray = (value: QueryParamValue): string[] =>
  Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];

const getMaxAdditionalMetricCount = (): number => Math.max(0, MAX_TABLE_METRIC_COLUMNS - 1);

const isSerializedQueryFilterEntry = (entry: unknown): entry is RAQIV2QueryFilter => {
  if (typeof entry !== 'object' || entry === null) {
    return false;
  }
  const candidate: { dimension?: unknown; values?: unknown } = entry;
  return (
    typeof candidate.dimension === 'string' &&
    Array.isArray(candidate.values) &&
    candidate.values.every((value: unknown) => typeof value === 'string')
  );
};

const isSerializedQueryFilterArray = (value: unknown): value is RAQIV2QueryFilter[] =>
  Array.isArray(value) && value.every((entry: unknown) => isSerializedQueryFilterEntry(entry));

const isSerializedTableColumnDocument = (
  value: unknown,
): value is { version: 1; columns: unknown[] } => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate: { version?: unknown; columns?: unknown } = value;
  return candidate.version === 1 && Array.isArray(candidate.columns);
};

export const serializeExploreTableMetricFilters = (
  filters: readonly RAQIV2QueryFilter[] | undefined,
): string => {
  if (!filters?.length) {
    return '';
  }
  return encodeURIComponent(JSON.stringify(filters));
};

export const deserializeExploreTableMetricFilters = (
  serialized: string,
): RAQIV2QueryFilter[] | undefined => {
  if (!serialized) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(serialized));
    return isSerializedQueryFilterArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

/**
 * The canonical table URL owns the complete ordered list, including the
 * primary item. Formula payloads reuse the bounded, versioned computed-metric
 * serializer instead of accepting unvalidated formula objects from the URL.
 */
export const deserializeExploreTableColumnsV1 = ({
  queryTableColumnsV1,
  availableMetrics,
}: ExploreControlledTableColumnsUrlInput): AnalyticsTableMetricColumn[] | null => {
  const serialized = getFirstQueryString(queryTableColumnsV1);
  if (!serialized) {
    return null;
  }
  const payload = serialized.startsWith(CompressedExploreTableColumnsV1Prefix)
    ? serialized.length <= MaxExploreTableColumnsQueryParamLength
      ? decompressQueryParamPayload(
          serialized.slice(CompressedExploreTableColumnsV1Prefix.length),
          MaxDecompressedExploreTableColumnsPayloadLength,
        )
      : null
    : serialized.length <= MaxDecompressedExploreTableColumnsPayloadLength
      ? serialized
      : null;
  if (!payload) {
    return null;
  }
  try {
    const document: unknown = JSON.parse(payload);
    if (!isSerializedTableColumnDocument(document)) {
      return null;
    }
    if (document.columns.length === 0 || document.columns.length > MAX_TABLE_METRIC_COLUMNS) {
      return null;
    }
    const keys = new Set<string>();
    const columns: AnalyticsTableMetricColumn[] = [];
    for (const entry of document.columns) {
      if (typeof entry !== 'object' || entry === null) {
        return null;
      }
      const candidate: { key?: unknown; type?: unknown; metric?: unknown; filters?: unknown } =
        entry;
      if (
        typeof candidate.key !== 'string' ||
        candidate.key.length === 0 ||
        candidate.key.length > 128 ||
        keys.has(candidate.key)
      ) {
        return null;
      }
      keys.add(candidate.key);
      if (candidate.type === 'metric') {
        if (
          typeof candidate.metric !== 'string' ||
          !isValidArrayEnumValue(availableMetrics, candidate.metric) ||
          (candidate.filters !== undefined && !isSerializedQueryFilterArray(candidate.filters))
        ) {
          return null;
        }
        columns.push({
          type: 'metric',
          key: candidate.key,
          metric: candidate.metric,
          ...(candidate.filters ? { filters: candidate.filters } : {}),
        });
        continue;
      }
      if (candidate.type !== 'formula' || typeof candidate.metric !== 'string') {
        return null;
      }
      const metric = deserializeComputedMetricFromQueryParam(candidate.metric);
      if (
        !metric ||
        !isComputedMetricAllowedForChartConfigurator({
          computedMetric: metric,
          allowedMetrics: availableMetrics,
        })
      ) {
        return null;
      }
      columns.push({ type: 'formula', key: candidate.key, metric });
    }
    return columns;
  } catch {
    return null;
  }
};

export const serializeExploreTableColumnsV1 = (
  tableColumns: readonly AnalyticsTableMetricColumn[],
): string | null => {
  const completedColumns = tableColumns
    .slice(0, MAX_TABLE_METRIC_COLUMNS)
    .filter((column) => column.metric !== null);
  if (completedColumns.length === 0) {
    return null;
  }
  const serializedColumns = completedColumns.flatMap<SerializedExploreTableColumnV1>((column) => {
    if (column.metric === null) {
      return [];
    }
    if (column.type === 'metric') {
      return [
        {
          key: column.key,
          type: column.type,
          metric: column.metric,
          ...(column.filters ? { filters: column.filters } : {}),
        },
      ];
    }
    const serializedMetric = serializeComputedMetricToQueryParam(column.metric);
    if (!serializedMetric) {
      return [];
    }
    return [
      {
        key: column.key,
        type: column.type,
        metric: serializedMetric,
      },
    ];
  });
  if (serializedColumns.length !== completedColumns.length) {
    return null;
  }
  const payload = JSON.stringify({
    version: 1,
    columns: serializedColumns,
  });
  return `${CompressedExploreTableColumnsV1Prefix}${compressQueryParamPayload(payload)}`;
};

const toTableMetricColumns = (
  columns: readonly { metric: TChartConfiguratorMetrics; filters?: readonly RAQIV2QueryFilter[] }[],
): AnalyticsTableMetricColumn[] =>
  columns.map(({ metric: tableMetric, filters }, index) => ({
    type: 'metric',
    key: `tableMetric_${index}_${tableMetric}`,
    metric: tableMetric,
    filters,
  }));

export const toExploreTableMetricColumnsWithMetric = (
  columns: readonly AnalyticsTableMetricColumn[],
): Extract<AnalyticsTableMetricColumn, { type: 'metric' }>[] =>
  columns.filter(
    (column): column is Extract<AnalyticsTableMetricColumn, { type: 'metric' }> =>
      column.type === 'metric' && column.metric !== null,
  );

export function deserializeExploreChartTypeParam(
  queryChartType: QueryParamValue,
  availableChartTypes: readonly ChartConfiguratorChartType[],
): ChartConfiguratorChartType | null {
  const chartType = getFirstQueryString(queryChartType);
  return chartType && isValidArrayEnumValue(availableChartTypes, chartType) ? chartType : null;
}

export function deserializeExploreGranularityParam(
  queryGranularity: QueryParamValue,
  defaultGranularity: TUIGranularity = RAQIV2MetricGranularity.OneDay,
): TUIGranularity {
  const granularity = getFirstQueryString(queryGranularity);
  if (granularity && isValidEnumValue(QueryParamGranularity, granularity)) {
    return queryGranularityToUiGranularity[granularity];
  }
  return defaultGranularity;
}

export function deserializeExploreBreakdownParam(
  queryBreakdown: QueryParamValue,
  isMetricVariantChartStateEnabled = false,
): readonly TRAQIV2Dimension[] {
  const values =
    typeof queryBreakdown === 'string'
      ? [queryBreakdown]
      : Array.isArray(queryBreakdown)
        ? queryBreakdown
        : [];
  const supported = values.filter(isSupportedBreakdownDimension);
  if (!isMetricVariantChartStateEnabled) {
    return toSelectableBreakdownDimensions(supported);
  }
  return toSelectableBreakdownDimensions(
    splitMetricVariantFromBreakdown(undefined, supported).breakdown,
  );
}

export function deserializeExploreL7SmoothingParam(queryL7Smoothing: QueryParamValue): boolean {
  const smoothingValue = getFirstQueryString(queryL7Smoothing);
  return smoothingValue === L7_SMOOTHING_QUERY_VALUE;
}

export function deserializeExploreOverlayOptionParam(
  queryOverlays: QueryParamValue,
): OverlayOption {
  const deserialized = deserializeOverlayParam(queryOverlays);
  if (deserialized === undefined || deserialized === 'none') {
    return 'none';
  }
  return overlayDiscriminantToOption[deserialized] ?? 'none';
}

export function buildExploreControlledOverlayStateFromUrlInput({
  queryOverlays,
  queryBenchmarkType,
  queryComparisonOffset,
  queryComparisonCustomStartTime,
}: ExploreControlledOverlayUrlInput): ExploreControlledOverlayState {
  return {
    overlayOption: deserializeExploreOverlayOptionParam(queryOverlays),
    benchmarkType: deserializeBenchmarkType(queryBenchmarkType),
    comparisonOffset: deserializeComparisonOffset(queryComparisonOffset),
    comparisonCustomStartDate: deserializeComparisonCustomStartDate(queryComparisonCustomStartTime),
  };
}

export function buildExploreControlledSeedFromPageState({
  metric,
  computedMetric,
  chartType,
  granularity,
  breakdown,
  l7Smoothing = computedMetric?.l7Smoothing ?? false,
}: ExploreControlledPageStateInput): ExploreControlledConfiguratorSeed {
  const initialState = buildControlledChartConfiguratorInitialState({
    metric,
    computedMetric,
    chartType,
    granularity,
    breakdownDimensions: breakdown,
    l7Smoothing,
  });
  return {
    initialState,
    seedKey: buildExploreControlledReseedKey({
      metric,
      computedMetric,
      chartType,
      granularity,
      breakdown,
      l7Smoothing,
    }),
    isOperationsToggleOn: computedMetric !== null,
    cleanupQueryParams: null,
  };
}

export function buildExploreControlledSeedFromUrlInput({
  queryMetric,
  queryComputedMetric,
  queryChartType,
  queryGranularity,
  queryBreakdown,
  queryL7Smoothing = null,
  queryTableColumnsV1 = null,
  queryTableMetric = null,
  queryTableMetricFilters = null,
  allowedMetrics,
  availableChartTypes,
  defaultGranularity = RAQIV2MetricGranularity.OneDay,
  isMetricVariantChartStateEnabled = false,
}: ExploreControlledCoreUrlInput): ExploreControlledConfiguratorSeed {
  const {
    metric: legacyMetric,
    computedMetric: legacyComputedMetric,
    cleanupQueryParams,
    l7SmoothingFromUrl,
  } = resolveExploreModeQueryState({
    queryMetric,
    queryComputedMetric,
    querySmoothing: queryL7Smoothing,
    allowedMetrics,
  });
  const chartType = deserializeExploreChartTypeParam(queryChartType, availableChartTypes);
  const tableColumns =
    chartType === ChartType.Table
      ? deserializeExploreTableColumnsV1({
          queryTableColumnsV1: queryTableColumnsV1 ?? null,
          availableMetrics: allowedMetrics,
        })
      : null;
  const primaryColumn = tableColumns?.[0];
  const computedMetric =
    primaryColumn?.type === 'formula' ? primaryColumn.metric : legacyComputedMetric;
  const primaryComputedMetricSource = computedMetric?.sources[0]?.metric;
  const metric =
    primaryColumn?.type === 'metric'
      ? primaryColumn.metric
      : primaryComputedMetricSource
        ? getUIMetricFromAtomicMetricLike(primaryComputedMetricSource)
        : legacyMetric;
  const computedMetricOwnsSmoothing = computedMetric !== null;
  const topLevelSmoothingFromUrl =
    l7SmoothingFromUrl || deserializeExploreL7SmoothingParam(queryL7Smoothing);
  const resolvedCleanupQueryParams =
    computedMetricOwnsSmoothing && getFirstQueryString(queryL7Smoothing) !== null
      ? { ...cleanupQueryParams, [ExploreL7SmoothingQueryKey]: null }
      : cleanupQueryParams;
  const seed = buildExploreControlledSeedFromPageState({
    metric,
    computedMetric,
    chartType,
    granularity: deserializeExploreGranularityParam(queryGranularity, defaultGranularity),
    breakdown: deserializeExploreBreakdownParam(queryBreakdown, isMetricVariantChartStateEnabled),
    l7Smoothing:
      computedMetric?.l7Smoothing ?? (!computedMetricOwnsSmoothing && topLevelSmoothingFromUrl),
  });
  const legacyTableAdditionalColumns =
    chartType === ChartType.Table
      ? deserializeExploreTableAdditionalColumnsParams({
          queryTableMetric: queryTableMetric ?? null,
          queryTableMetricFilters: queryTableMetricFilters ?? null,
          availableMetrics: allowedMetrics,
        })
      : [];
  const fallbackTableColumns: AnalyticsTableMetricColumn[] =
    chartType === ChartType.Table
      ? [
          computedMetric
            ? { type: 'formula', key: 'tableColumn_1', metric: computedMetric }
            : { type: 'metric', key: 'tableColumn_1', metric },
          ...legacyTableAdditionalColumns,
        ]
      : [];
  const resolvedTableColumns = tableColumns ?? fallbackTableColumns;
  const initialState = {
    ...seed.initialState,
    ...(chartType === ChartType.Table ? { tableColumns: resolvedTableColumns } : {}),
  };
  return {
    ...seed,
    initialState,
    seedKey:
      chartType === ChartType.Table
        ? `${seed.seedKey}:${serializeExploreTableColumnsV1(resolvedTableColumns) ?? ''}`
        : seed.seedKey,
    cleanupQueryParams: resolvedCleanupQueryParams,
  };
}

export function serializeExploreChartTypeGranularityParams({
  chartType,
  granularity,
}: {
  readonly chartType: ChartConfiguratorChartType | null;
  readonly granularity: TUIGranularity;
}): Pick<
  ExploreControlledCoreUrlParams,
  AnalyticsQueryParams.ChartType | AnalyticsQueryParams.Granularity
> {
  return {
    [AnalyticsQueryParams.ChartType]: chartType,
    [AnalyticsQueryParams.Granularity]: uiGranularityToQueryGranularity[granularity],
  };
}

export function serializeExploreOverlayParams({
  overlayOption,
  benchmarkType,
  comparisonOffset,
  comparisonCustomStartDate,
}: ExploreControlledOverlayState): Pick<
  ExploreControlledCoreUrlParams,
  | AnalyticsQueryParams.Overlays
  | AnalyticsQueryParams.OverlayBenchmarkType
  | AnalyticsQueryParams.OverlayComparisonOffset
  | AnalyticsQueryParams.OverlayComparisonCustomStartTime
> {
  return {
    [AnalyticsQueryParams.Overlays]: serializeOverlayParam(
      overlayOptionToDiscriminant[overlayOption],
    ),
    [AnalyticsQueryParams.OverlayBenchmarkType]:
      overlayOption === 'benchmarks' ? serializeBenchmarkType(benchmarkType) : null,
    [AnalyticsQueryParams.OverlayComparisonOffset]:
      overlayOption === 'period-over-period' ? serializeComparisonOffset(comparisonOffset) : null,
    [AnalyticsQueryParams.OverlayComparisonCustomStartTime]:
      overlayOption === 'period-over-period'
        ? serializeComparisonCustomStartDate(comparisonCustomStartDate)
        : null,
  };
}

export function deserializeExploreTableAdditionalColumnsParams({
  queryTableMetric,
  queryTableMetricFilters,
  availableMetrics,
}: ExploreControlledTableAdditionalColumnsUrlInput): AnalyticsTableMetricColumn[] {
  const rawMetricValues = getQueryArray(queryTableMetric);
  const validatedMetrics = rawMetricValues
    .filter((value): value is TChartConfiguratorMetrics =>
      isValidArrayEnumValue(availableMetrics, value),
    )
    .slice(0, getMaxAdditionalMetricCount());
  const rawFilterValues = getQueryArray(queryTableMetricFilters);
  return toTableMetricColumns(
    validatedMetrics.map((metric, index) => ({
      metric,
      filters: deserializeExploreTableMetricFilters(rawFilterValues[index] ?? ''),
    })),
  );
}

export function serializeExploreTableAdditionalColumnsParams(
  tableAdditionalColumns: readonly AnalyticsTableMetricColumn[],
): Pick<
  ExploreControlledCoreUrlParams,
  AnalyticsQueryParams.TableMetric | AnalyticsQueryParams.TableMetricFilters
> {
  const nextColumns = toExploreTableMetricColumnsWithMetric(tableAdditionalColumns).slice(
    0,
    getMaxAdditionalMetricCount(),
  );
  const nextTableMetricParams = nextColumns
    .flatMap((column) => (column.metric ? [column.metric] : []))
    .slice(0, getMaxAdditionalMetricCount());
  const nextSerializedFilters = nextColumns.map((column) =>
    serializeExploreTableMetricFilters(column.filters),
  );
  const hasAnyFilterPayload = nextSerializedFilters.some((value) => value !== '');
  return {
    [AnalyticsQueryParams.TableMetric]:
      nextTableMetricParams.length > 0 ? nextTableMetricParams : null,
    [AnalyticsQueryParams.TableMetricFilters]: hasAnyFilterPayload ? nextSerializedFilters : null,
  };
}

export function deserializeExploreAnnotationParams({
  queryAnnotation,
  queryFilterAnnotation,
}: ExploreControlledAnnotationsUrlInput): AnnotationOptions[] {
  const parseAnnotationTypes = (value: QueryParamValue): Array<AnnotationType | 'None'> =>
    getQueryArray(value).filter(
      (entry): entry is AnnotationType | 'None' =>
        entry === 'None' || isValidEnumValue(AnnotationType, entry),
    );
  const annotationTypes = parseAnnotationTypes(queryAnnotation);
  const legacyAnnotationTypes = parseAnnotationTypes(queryFilterAnnotation);
  return getAnnotationOptionsFromAnnotationTypes(
    annotationTypes.length > 0 ? annotationTypes : legacyAnnotationTypes,
  );
}

export function serializeExploreAnnotationParams(
  annotationOptions: readonly AnnotationOptions[],
): Pick<ExploreControlledCoreUrlParams, AnalyticsQueryParams.Annotation> {
  return {
    [AnalyticsQueryParams.Annotation]: getAnnotationTypesFromAnnotationOptions([
      ...annotationOptions,
    ]),
  };
}

export function buildExploreControlledSourceStateFromUrlInput({
  queryMetric,
  queryCustomEventName,
}: ExploreControlledSourceUrlInput): ExploreControlledSourceUrlState {
  return {
    isCustomEventsMode:
      getFirstQueryString(queryMetric) === RAQIV2UIMetric.CustomEventsV2 ||
      getFirstQueryString(queryCustomEventName) !== null,
  };
}

export function serializeExploreCustomEventsSourceParams({
  enabled,
  currentMetric,
}: {
  readonly enabled: boolean;
  readonly currentMetric: TChartConfiguratorMetrics | null;
}): ExploreControlledCoreUrlParams {
  if (enabled) {
    return {
      [AnalyticsQueryParams.Metric]: RAQIV2UIMetric.CustomEventsV2,
    };
  }
  return {
    [AnalyticsQueryParams.Metric]:
      currentMetric === RAQIV2UIMetric.CustomEventsV2 ? null : currentMetric,
    [ExploreCustomEventNameQueryKey]: null,
    [ExploreCustomEventAggregationTypeQueryKey]: null,
  };
}

export function serializeExploreBenchmarkTypeParams(
  benchmarkType: BenchmarkOverlayType | null,
): Pick<ExploreControlledCoreUrlParams, AnalyticsQueryParams.OverlayBenchmarkType> {
  return {
    [AnalyticsQueryParams.OverlayBenchmarkType]: serializeBenchmarkType(benchmarkType),
  };
}

export function serializeExploreComparisonOffsetParams(
  comparisonOffset: ComparisonOffsetValue,
): Pick<
  ExploreControlledCoreUrlParams,
  | AnalyticsQueryParams.OverlayComparisonOffset
  | AnalyticsQueryParams.OverlayComparisonCustomStartTime
> {
  return {
    [AnalyticsQueryParams.OverlayComparisonOffset]: serializeComparisonOffset(comparisonOffset),
    [AnalyticsQueryParams.OverlayComparisonCustomStartTime]: null,
  };
}

export function serializeExploreComparisonCustomStartDateParams(
  comparisonCustomStartDate: ComparisonCustomStartDateValue,
): Pick<
  ExploreControlledCoreUrlParams,
  | AnalyticsQueryParams.OverlayComparisonOffset
  | AnalyticsQueryParams.OverlayComparisonCustomStartTime
> {
  return {
    [AnalyticsQueryParams.OverlayComparisonOffset]: null,
    [AnalyticsQueryParams.OverlayComparisonCustomStartTime]:
      serializeComparisonCustomStartDate(comparisonCustomStartDate),
  };
}

export function buildExploreControlledReseedKey({
  metric,
  computedMetric,
  chartType,
  granularity,
  l7Smoothing = computedMetric?.l7Smoothing ?? false,
}: ExploreControlledPageStateInput): string {
  return JSON.stringify({
    metric: computedMetric ? null : metric,
    computedMetric: computedMetric ? serializeComputedMetricToQueryParam(computedMetric) : null,
    chartType,
    granularity: uiGranularityToQueryGranularity[granularity],
    l7Smoothing,
  });
}

export function serializeExploreMetricParams({
  metric,
  computedMetric,
  smoothingOption = SmoothingOptionValue.None,
}: {
  readonly metric: TChartConfiguratorMetrics | null;
  readonly computedMetric: ComputedMetric | null;
  readonly smoothingOption?: SmoothingOption;
}): Pick<
  ExploreControlledCoreUrlParams,
  | AnalyticsQueryParams.Metric
  | AnalyticsQueryParams.ComputedMetric
  | typeof ExploreL7SmoothingQueryKey
> {
  const serializedComputedMetric = computedMetric
    ? serializeComputedMetricToQueryParam(computedMetric)
    : null;
  return {
    [AnalyticsQueryParams.Metric]: computedMetric ? null : metric,
    [AnalyticsQueryParams.ComputedMetric]: serializedComputedMetric,
    [ExploreL7SmoothingQueryKey]:
      !computedMetric && metric && smoothingOption === SmoothingOptionValue.L7MovingAverage
        ? L7_SMOOTHING_QUERY_VALUE
        : null,
  };
}

export function deserializeExploreMetricParam(
  queryMetric: QueryParamValue,
  allowedMetrics: readonly TChartConfiguratorMetrics[],
): TChartConfiguratorMetrics | null {
  const metric = getFirstQueryString(queryMetric);
  if (!metric || !isChartConfiguratorMetric(metric)) {
    return null;
  }
  return allowedMetrics.includes(metric) ? metric : null;
}
