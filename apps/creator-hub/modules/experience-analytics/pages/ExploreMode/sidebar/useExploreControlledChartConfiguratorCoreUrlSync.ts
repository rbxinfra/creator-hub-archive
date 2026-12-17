import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
  RAQIV2UIMetric,
} from '@rbx/creator-analytics/configured';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { ChartConfiguratorChartType } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import {
  ControlledChartConfiguratorActionType,
  projectFirstCompletedTableColumnToChartSelection,
} from '@modules/experience-analytics-shared/chartConfigurator/controlledChartConfiguratorState';
import type {
  ComparisonCustomStartDateValue,
  ComparisonOffsetValue,
} from '@modules/experience-analytics-shared/chartConfigurator/overlayUrlParams';
import { isComputedMetricAllowedForChartConfigurator } from '@modules/experience-analytics-shared/chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import {
  SmoothingOptionValue,
  type SmoothingOption,
} from '@modules/experience-analytics-shared/chartConfigurator/smoothingOptions';
import type { OverlayOption } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorOverlaysControl';
import useControlledChartConfiguratorDraft from '@modules/experience-analytics-shared/components/chartConfigurator/useControlledChartConfiguratorDraft';
import type { AnalyticsTableMetricColumn } from '@modules/experience-analytics-shared/components/RAQIV2/table/AnalyticsTableMetricColumn';
import type { AnnotationOptions } from '@modules/experience-analytics-shared/constants/annotationConfig';
import {
  BREAKDOWN_NONE_SENTINEL,
  parseBreakdown,
} from '@modules/experience-analytics-shared/context/rawQueryParams/queryParamParsers';
import { serializeExploreTableColumnsV1 } from '@modules/experience-analytics-shared/exploreMode/exploreTableColumnsUrlCodec';
import { isL7SmoothingDisabled } from '@modules/experience-analytics-shared/exploreMode/l7SmoothingEligibility';
import type { BenchmarkOverlayType } from '@modules/experience-analytics-shared/hooks/useAnalyticsBenchmarks';
import useMetricVariantChartStateEnabled from '@modules/experience-analytics-shared/hooks/useMetricVariantChartStateEnabled';
import type { ComputedMetric } from '@modules/experience-analytics-shared/types/ComputedMetric';
import type { TUIGranularity } from '@modules/experience-analytics-shared/utils/seriesGranularities';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import {
  ExploreCustomEventAggregationTypeQueryKey,
  ExploreL7SmoothingQueryKey,
  ExploreCustomEventNameQueryKey,
  buildExploreControlledOverlayStateFromUrlInput,
  buildExploreControlledSeedFromUrlInput,
  type ExploreControlledOverlayState,
  deserializeExploreAnnotationParams,
  serializeExploreLaunchIntentCleanupParams,
  serializeExploreBenchmarkTypeParams,
  serializeExploreChartTypeGranularityParams,
  serializeExploreAnnotationParams,
  serializeExploreComparisonCustomStartDateParams,
  serializeExploreComparisonOffsetParams,
  serializeExploreCustomEventsSourceParams,
  serializeExploreMetricParams,
  serializeExploreOverlayParams,
} from './exploreControlledChartConfiguratorState';

const withL7Smoothing = (
  computedMetric: ComputedMetric | null,
  smoothingOption: SmoothingOption,
): ComputedMetric | null => {
  if (!computedMetric) {
    return null;
  }
  return {
    ...computedMetric,
    l7Smoothing: smoothingOption === SmoothingOptionValue.L7MovingAverage,
  };
};

const exploreControlledCoreQueryKeys = [
  AnalyticsQueryParams.MinTime,
  AnalyticsQueryParams.MaxTime,
  AnalyticsQueryParams.RangeType,
  AnalyticsQueryParams.Metric,
  AnalyticsQueryParams.ComputedMetric,
  AnalyticsQueryParams.ChartType,
  AnalyticsQueryParams.Granularity,
  AnalyticsQueryParams.Breakdown,
  AnalyticsQueryParams.Overlays,
  AnalyticsQueryParams.OverlayBenchmarkType,
  AnalyticsQueryParams.OverlayComparisonOffset,
  AnalyticsQueryParams.OverlayComparisonCustomStartTime,
  AnalyticsQueryParams.TableMetric,
  AnalyticsQueryParams.TableMetricFilters,
  AnalyticsQueryParams.TableColumnsV1,
  AnalyticsQueryParams.Annotation,
  AnalyticsQueryParams.FilterAnnotation,
  AnalyticsQueryParams.Preset,
  AnalyticsQueryParams.Referrer,
  ExploreCustomEventNameQueryKey,
  ExploreCustomEventAggregationTypeQueryKey,
  ExploreL7SmoothingQueryKey,
] as const;
const ComputedMetricUrlSyncDebounceMs = 500;

type SetQueryParamsOptions = Parameters<ReturnType<typeof useQueryParams>[1]>[1];
export type ExploreModeQueryParamsOptions = SetQueryParamsOptions;
const applyExploreOverlayStatePatch = (
  current: ExploreControlledOverlayState,
  patch: Partial<ExploreControlledOverlayState>,
): ExploreControlledOverlayState => ({
  ...current,
  ...patch,
});

export type UseExploreControlledChartConfiguratorCoreUrlSyncArgs = {
  readonly allowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly availableChartTypes: readonly ChartConfiguratorChartType[];
  readonly defaultGranularity?: TUIGranularity;
};

export default function useExploreControlledChartConfiguratorCoreUrlSync({
  allowedMetrics,
  availableChartTypes,
  defaultGranularity = RAQIV2MetricGranularity.OneDay,
}: UseExploreControlledChartConfiguratorCoreUrlSyncArgs) {
  const isMetricVariantChartStateEnabled = useMetricVariantChartStateEnabled();
  const [queryParams, setCoreQueryParams] = useQueryParams(exploreControlledCoreQueryKeys);
  const setQueryParams = useCallback(
    (values: Parameters<typeof setCoreQueryParams>[0], options?: SetQueryParamsOptions) => {
      const params = {
        ...serializeExploreLaunchIntentCleanupParams(),
        ...values,
      };
      if (options) {
        setCoreQueryParams(params, options);
        return;
      }
      setCoreQueryParams(params);
    },
    [setCoreQueryParams],
  );
  const queryTableColumnsV1 = queryParams[AnalyticsQueryParams.TableColumnsV1];
  const queryTableColumnsV1Key = JSON.stringify(queryTableColumnsV1);
  const [tableColumnsSeedState, setTableColumnsSeedState] = useState<{
    queryKey: string | undefined;
    value: typeof queryTableColumnsV1;
    draftColumns: readonly AnalyticsTableMetricColumn[] | undefined;
    navigationRevision: number;
  }>(() => ({
    queryKey: queryTableColumnsV1Key,
    value: queryTableColumnsV1,
    draftColumns: undefined,
    navigationRevision: 0,
  }));
  const [pendingTableColumnsWriteQueryKeys, setPendingTableColumnsWriteQueryKeys] = useState<
    string[]
  >([]);
  if (tableColumnsSeedState.queryKey !== queryTableColumnsV1Key) {
    const pendingWriteIndex =
      queryTableColumnsV1Key === undefined
        ? -1
        : pendingTableColumnsWriteQueryKeys.indexOf(queryTableColumnsV1Key);
    if (pendingWriteIndex >= 0) {
      setPendingTableColumnsWriteQueryKeys((pendingKeys) =>
        pendingKeys.slice(pendingWriteIndex + 1),
      );
      setTableColumnsSeedState((previousState) => ({
        ...previousState,
        queryKey: queryTableColumnsV1Key,
      }));
    } else {
      setPendingTableColumnsWriteQueryKeys([]);
      setTableColumnsSeedState({
        queryKey: queryTableColumnsV1Key,
        value: queryTableColumnsV1,
        draftColumns: undefined,
        navigationRevision: tableColumnsSeedState.navigationRevision + 1,
      });
    }
  }
  const tableColumnsSeedParam = tableColumnsSeedState.value;
  const seed = useMemo(() => {
    const urlSeed = buildExploreControlledSeedFromUrlInput({
      queryMetric: queryParams[AnalyticsQueryParams.Metric],
      queryComputedMetric: queryParams[AnalyticsQueryParams.ComputedMetric],
      queryChartType: queryParams[AnalyticsQueryParams.ChartType],
      queryGranularity: queryParams[AnalyticsQueryParams.Granularity],
      queryBreakdown: queryParams[AnalyticsQueryParams.Breakdown],
      queryL7Smoothing: queryParams[ExploreL7SmoothingQueryKey],
      queryTableColumnsV1: tableColumnsSeedParam,
      queryTableMetric: queryParams[AnalyticsQueryParams.TableMetric],
      queryTableMetricFilters: queryParams[AnalyticsQueryParams.TableMetricFilters],
      allowedMetrics,
      availableChartTypes,
      defaultGranularity,
      isMetricVariantChartStateEnabled,
    });
    return {
      ...urlSeed,
      // Navigating back to the original URL must reset even if its serialized
      // seed matches the one retained while local drafts were being edited.
      seedKey: `${urlSeed.seedKey}:${tableColumnsSeedState.navigationRevision}`,
    };
  }, [
    allowedMetrics,
    availableChartTypes,
    defaultGranularity,
    isMetricVariantChartStateEnabled,
    queryParams,
    tableColumnsSeedParam,
    tableColumnsSeedState.navigationRevision,
  ]);
  const overlayState = useMemo(
    () =>
      buildExploreControlledOverlayStateFromUrlInput({
        queryOverlays: queryParams[AnalyticsQueryParams.Overlays],
        queryBenchmarkType: queryParams[AnalyticsQueryParams.OverlayBenchmarkType],
        queryComparisonOffset: queryParams[AnalyticsQueryParams.OverlayComparisonOffset],
        queryComparisonCustomStartTime:
          queryParams[AnalyticsQueryParams.OverlayComparisonCustomStartTime],
      }),
    [queryParams],
  );
  const overlayStateRef = useRef(overlayState);
  useEffect(() => {
    overlayStateRef.current = overlayState;
  }, [overlayState]);
  const annotationOptions = useMemo(
    () =>
      deserializeExploreAnnotationParams({
        queryAnnotation: queryParams[AnalyticsQueryParams.Annotation],
        queryFilterAnnotation: queryParams[AnalyticsQueryParams.FilterAnnotation],
      }),
    [queryParams],
  );
  const draftInitialState = useMemo(
    () => ({
      ...seed.initialState,
      // Persistence omits unfinished columns. Keep the full local draft through
      // our own URL acknowledgements and unrelated query changes.
      tableColumns: tableColumnsSeedState.draftColumns ?? seed.initialState.tableColumns,
    }),
    [seed.initialState, tableColumnsSeedState.draftColumns],
  );
  const {
    state,
    dispatch,
    displayMetric,
    displaySourceMetrics,
    dateRangeOptions,
    hasUnsupportedSourceMetrics,
    hasSharedDateRanges,
  } = useControlledChartConfiguratorDraft({
    allowedMetrics,
    initialState: draftInitialState,
    seedKey: seed.seedKey,
  });
  const queryGranularity = queryParams[AnalyticsQueryParams.Granularity];
  const [granularityExplicitState, setGranularityExplicitState] = useState(() => ({
    seedKey: seed.seedKey,
    queryGranularity,
    hasLocalExplicitGranularity: false,
  }));
  if (
    granularityExplicitState.seedKey !== seed.seedKey ||
    granularityExplicitState.queryGranularity !== queryGranularity
  ) {
    setGranularityExplicitState({
      seedKey: seed.seedKey,
      queryGranularity,
      hasLocalExplicitGranularity: false,
    });
  }
  const isGranularityExplicit =
    queryGranularity != null || granularityExplicitState.hasLocalExplicitGranularity;
  const pendingComputedMetricUrlSyncRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingComputedMetricUrlSync = useCallback(() => {
    if (pendingComputedMetricUrlSyncRef.current) {
      clearTimeout(pendingComputedMetricUrlSyncRef.current);
      pendingComputedMetricUrlSyncRef.current = null;
    }
  }, []);

  useEffect(() => {
    // A changed URL seed is an external navigation boundary. Do not let a
    // formula edit queued against the previous URL overwrite that navigation.
    clearPendingComputedMetricUrlSync();
    return clearPendingComputedMetricUrlSync;
  }, [clearPendingComputedMetricUrlSync, seed.seedKey]);

  const setMetricQueryParams = useCallback(
    (
      nextMetric: TChartConfiguratorMetrics | null,
      nextComputedMetric: ComputedMetric | null,
      nextSmoothingOption: SmoothingOption = state.smoothingOption,
      options?: SetQueryParamsOptions,
    ) => {
      const params = serializeExploreMetricParams({
        metric: nextMetric,
        computedMetric: nextComputedMetric,
        smoothingOption: nextSmoothingOption,
      });
      if (options) {
        setQueryParams(params, options);
        return;
      }
      setQueryParams(params);
    },
    [setQueryParams, state.smoothingOption],
  );

  const setComputedMetricQueryParams = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null, nextComputedMetric: ComputedMetric | null) => {
      clearPendingComputedMetricUrlSync();
      const params = serializeExploreMetricParams({
        metric: nextMetric,
        computedMetric: nextComputedMetric,
        smoothingOption: state.smoothingOption,
      });
      if (!nextComputedMetric) {
        setQueryParams(params, { skipHistory: true });
        return;
      }
      pendingComputedMetricUrlSyncRef.current = setTimeout(() => {
        pendingComputedMetricUrlSyncRef.current = null;
        setQueryParams(params, { skipHistory: true });
      }, ComputedMetricUrlSyncDebounceMs);
    },
    [clearPendingComputedMetricUrlSync, setQueryParams, state.smoothingOption],
  );

  const hasLaunchIntentQuery =
    queryParams[AnalyticsQueryParams.Preset] != null ||
    queryParams[AnalyticsQueryParams.Referrer] != null;
  useEffect(() => {
    if (!seed.cleanupQueryParams && !hasLaunchIntentQuery) {
      return;
    }
    setQueryParams(seed.cleanupQueryParams ?? {}, { skipHistory: true });
  }, [hasLaunchIntentQuery, seed.cleanupQueryParams, setQueryParams]);

  // Metric and source-owned filters share one URL owner. In particular,
  // leaving Custom Events must not issue separate router writes from metric
  // and filter providers because each write would clone the same stale query.
  const setMetric = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null) => {
      const metric = nextMetric && allowedMetrics.includes(nextMetric) ? nextMetric : null;
      clearPendingComputedMetricUrlSync();
      dispatch({ type: ControlledChartConfiguratorActionType.SetMetric, metric });
      const metricParams = serializeExploreMetricParams({
        metric,
        computedMetric: null,
        smoothingOption: state.smoothingOption,
      });
      setQueryParams(
        metric === RAQIV2UIMetric.CustomEventsV2
          ? metricParams
          : {
              ...metricParams,
              ...serializeExploreCustomEventsSourceParams({
                enabled: false,
                currentMetric: metric,
              }),
            },
      );
    },
    [
      allowedMetrics,
      clearPendingComputedMetricUrlSync,
      dispatch,
      setQueryParams,
      state.smoothingOption,
    ],
  );

  const setCustomEventSource = useCallback(
    (customEventName: string) => {
      const metric = allowedMetrics.includes(RAQIV2UIMetric.CustomEventsV2)
        ? RAQIV2UIMetric.CustomEventsV2
        : null;
      clearPendingComputedMetricUrlSync();
      dispatch({ type: ControlledChartConfiguratorActionType.SetMetric, metric });
      setQueryParams({
        ...serializeExploreMetricParams({
          metric,
          computedMetric: null,
          smoothingOption: state.smoothingOption,
        }),
        [ExploreCustomEventNameQueryKey]: metric ? customEventName : null,
      });
    },
    [
      allowedMetrics,
      clearPendingComputedMetricUrlSync,
      dispatch,
      setQueryParams,
      state.smoothingOption,
    ],
  );

  const setMetricWithGranularity = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null, granularity: TUIGranularity) => {
      const metric = nextMetric && allowedMetrics.includes(nextMetric) ? nextMetric : null;
      clearPendingComputedMetricUrlSync();
      dispatch({ type: ControlledChartConfiguratorActionType.SetMetric, metric });
      dispatch({ type: ControlledChartConfiguratorActionType.CoerceGranularity, granularity });
      setQueryParams({
        ...serializeExploreMetricParams({
          metric,
          computedMetric: null,
          smoothingOption: state.smoothingOption,
        }),
        ...serializeExploreChartTypeGranularityParams({
          chartType: state.chartTypeOverride,
          granularity,
        }),
        ...(metric === RAQIV2UIMetric.CustomEventsV2
          ? {}
          : serializeExploreCustomEventsSourceParams({
              enabled: false,
              currentMetric: metric,
            })),
      });
    },
    [
      allowedMetrics,
      clearPendingComputedMetricUrlSync,
      dispatch,
      setQueryParams,
      state.chartTypeOverride,
      state.smoothingOption,
    ],
  );

  // URL sync rule: write committed user selections immediately, but keep
  // in-progress editor drafts local until they become serializable committed
  // state. This mirrors table metric columns: empty columns and incomplete
  // formulas are valid drafts, not instructions to clear URL state.
  const setComputedMetric = useCallback(
    (nextComputedMetric: ComputedMetric | null) => {
      const nextComputedMetricWithSmoothing = withL7Smoothing(
        nextComputedMetric,
        state.smoothingOption,
      );
      const computedMetric =
        nextComputedMetricWithSmoothing &&
        isComputedMetricAllowedForChartConfigurator({
          computedMetric: nextComputedMetricWithSmoothing,
          allowedMetrics,
        })
          ? nextComputedMetricWithSmoothing
          : null;
      if (computedMetric === null && state.isOperationsToggleOn) {
        // The equation builder emits `null` for in-progress invalid drafts
        // (for example `A+`). Keep the last committed formula in reducer/URL
        // state until the user either produces a valid formula or explicitly
        // exits operations mode.
        return;
      }
      dispatch({
        type: ControlledChartConfiguratorActionType.SetComputedMetric,
        computedMetric,
      });
      setComputedMetricQueryParams(state.metric, computedMetric);
    },
    [
      allowedMetrics,
      dispatch,
      setComputedMetricQueryParams,
      state.isOperationsToggleOn,
      state.metric,
      state.smoothingOption,
    ],
  );

  const queryBreakdown = queryParams[AnalyticsQueryParams.Breakdown];
  const tableExitQueryParams = useMemo(() => {
    const breakdown = parseBreakdown(queryBreakdown) ?? [];
    const chartBreakdown = breakdown.filter((dimension) => dimension !== RAQIV2Dimension.ItemSku);
    return {
      [AnalyticsQueryParams.TableColumnsV1]: null,
      ...serializeExploreMetricParams({
        ...projectFirstCompletedTableColumnToChartSelection(state.tableColumns),
        smoothingOption: state.smoothingOption,
      }),
      // Remove the table-only breakdown in the chart navigation itself.
      ...(chartBreakdown.length !== breakdown.length && {
        [AnalyticsQueryParams.Breakdown]:
          chartBreakdown.length > 0 ? chartBreakdown : BREAKDOWN_NONE_SENTINEL,
      }),
    };
  }, [queryBreakdown, state.smoothingOption, state.tableColumns]);

  const setChartType = useCallback(
    (chartType: ChartConfiguratorChartType | null, options?: SetQueryParamsOptions) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetChartType, chartType });
      const isLeavingTable =
        chartType !== ChartType.Table && state.chartTypeOverride === ChartType.Table;
      const params = {
        [AnalyticsQueryParams.ChartType]: chartType,
        ...(isLeavingTable && tableExitQueryParams),
      };
      if (options) {
        setQueryParams(params, options);
        return;
      }
      setQueryParams(params);
    },
    [dispatch, setQueryParams, state.chartTypeOverride, tableExitQueryParams],
  );

  const setGranularity = useCallback(
    (granularity: TUIGranularity) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetGranularity, granularity });
      setGranularityExplicitState((previousState) => ({
        ...previousState,
        hasLocalExplicitGranularity: true,
      }));
      setQueryParams(
        serializeExploreChartTypeGranularityParams({
          chartType: state.chartTypeOverride,
          granularity,
        }),
      );
    },
    [dispatch, setQueryParams, state.chartTypeOverride],
  );

  const setChartTypeWithGranularity = useCallback(
    (chartType: ChartConfiguratorChartType | null, granularity: TUIGranularity) => {
      if (chartType) {
        dispatch({
          type: ControlledChartConfiguratorActionType.SetChartTypeWithGranularity,
          chartType,
          granularity,
        });
      } else {
        dispatch({ type: ControlledChartConfiguratorActionType.SetGranularity, granularity });
      }
      const isLeavingTable =
        chartType !== ChartType.Table && state.chartTypeOverride === ChartType.Table;
      setQueryParams({
        ...serializeExploreChartTypeGranularityParams({ chartType, granularity }),
        ...(isLeavingTable && tableExitQueryParams),
      });
    },
    [dispatch, setQueryParams, state.chartTypeOverride, tableExitQueryParams],
  );

  const setDateRangeTypeWithGranularity = useCallback(
    (rangeType: RAQIV2DateRangeType, granularity: TUIGranularity) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetGranularity, granularity });
      setGranularityExplicitState((previousState) => ({
        ...previousState,
        hasLocalExplicitGranularity: false,
      }));
      setQueryParams({
        [AnalyticsQueryParams.MinTime]: null,
        [AnalyticsQueryParams.MaxTime]: null,
        [AnalyticsQueryParams.RangeType]: rangeType,
        ...serializeExploreChartTypeGranularityParams({
          chartType: state.chartTypeOverride,
          granularity,
        }),
      });
    },
    [dispatch, setQueryParams, state.chartTypeOverride],
  );

  const setCustomDateRangeWithGranularity = useCallback(
    (startDate: Date, endDate: Date, granularity: TUIGranularity) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetGranularity, granularity });
      setGranularityExplicitState((previousState) => ({
        ...previousState,
        hasLocalExplicitGranularity: false,
      }));
      setQueryParams({
        [AnalyticsQueryParams.MinTime]: startDate.getTime(),
        [AnalyticsQueryParams.MaxTime]: endDate.getTime(),
        [AnalyticsQueryParams.RangeType]: RAQIV2DateRangeType.Custom,
        ...serializeExploreChartTypeGranularityParams({
          chartType: state.chartTypeOverride,
          granularity,
        }),
      });
    },
    [dispatch, setQueryParams, state.chartTypeOverride],
  );

  const setOperationsToggle = useCallback(
    (enabled: boolean, seededComputedMetric: ComputedMetric | null) => {
      const seededComputedMetricWithSmoothing = withL7Smoothing(
        seededComputedMetric,
        state.smoothingOption,
      );
      const computedMetric =
        enabled &&
        seededComputedMetricWithSmoothing &&
        isComputedMetricAllowedForChartConfigurator({
          computedMetric: seededComputedMetricWithSmoothing,
          allowedMetrics,
        })
          ? seededComputedMetricWithSmoothing
          : null;
      dispatch({
        type: ControlledChartConfiguratorActionType.SetOperationsToggle,
        enabled,
        seededComputedMetric: computedMetric,
      });
      setComputedMetricQueryParams(state.metric, computedMetric);
    },
    [allowedMetrics, dispatch, setComputedMetricQueryParams, state.metric, state.smoothingOption],
  );

  const setSmoothingOption = useCallback(
    (smoothingOption: SmoothingOption) => {
      dispatch({
        type: ControlledChartConfiguratorActionType.SetSmoothingOption,
        smoothingOption,
      });
      clearPendingComputedMetricUrlSync();
      if (!state.computedMetric) {
        setMetricQueryParams(state.metric, null, smoothingOption, { skipHistory: true });
        return;
      }
      const computedMetric = withL7Smoothing(state.computedMetric, smoothingOption);
      setQueryParams(serializeExploreMetricParams({ metric: state.metric, computedMetric }), {
        skipHistory: true,
      });
    },
    [
      clearPendingComputedMetricUrlSync,
      dispatch,
      setMetricQueryParams,
      setQueryParams,
      state.computedMetric,
      state.metric,
    ],
  );

  const setOverlayOption = useCallback(
    (overlayOption: OverlayOption) => {
      const nextOverlayState = applyExploreOverlayStatePatch(overlayStateRef.current, {
        overlayOption,
      });
      overlayStateRef.current = nextOverlayState;
      setQueryParams(serializeExploreOverlayParams(nextOverlayState));
    },
    [setQueryParams],
  );

  const setBenchmarkOverlayType = useCallback(
    (benchmarkType: BenchmarkOverlayType | null) => {
      const nextOverlayState = applyExploreOverlayStatePatch(overlayStateRef.current, {
        benchmarkType,
      });
      overlayStateRef.current = nextOverlayState;
      setQueryParams(serializeExploreBenchmarkTypeParams(benchmarkType));
    },
    [setQueryParams],
  );

  const setComparisonOffset = useCallback(
    (comparisonOffset: ComparisonOffsetValue) => {
      const nextOverlayState = applyExploreOverlayStatePatch(overlayStateRef.current, {
        comparisonOffset,
        comparisonCustomStartDate: undefined,
      });
      overlayStateRef.current = nextOverlayState;
      setQueryParams(serializeExploreComparisonOffsetParams(comparisonOffset));
    },
    [setQueryParams],
  );

  const setComparisonCustomStartDate = useCallback(
    (
      comparisonCustomStartDate: ComparisonCustomStartDateValue,
      options?: SetQueryParamsOptions,
    ) => {
      const nextOverlayState = applyExploreOverlayStatePatch(overlayStateRef.current, {
        comparisonCustomStartDate,
        comparisonOffset: undefined,
      });
      overlayStateRef.current = nextOverlayState;
      const params = serializeExploreComparisonCustomStartDateParams(comparisonCustomStartDate);
      if (options) {
        setQueryParams(params, options);
        return;
      }
      setQueryParams(params);
    },
    [setQueryParams],
  );

  const setTableColumns = useCallback(
    (columns: readonly AnalyticsTableMetricColumn[]) => {
      const nextColumns = [...columns];
      const serializedTableColumns = serializeExploreTableColumnsV1(nextColumns);
      dispatch({
        type: ControlledChartConfiguratorActionType.SetTableColumns,
        tableColumns: nextColumns,
      });
      setTableColumnsSeedState((previousState) => ({
        ...previousState,
        draftColumns: nextColumns,
      }));
      if (serializedTableColumns === null) {
        return;
      }
      setPendingTableColumnsWriteQueryKeys((pendingKeys) => [
        ...pendingKeys,
        JSON.stringify(serializedTableColumns),
      ]);
      setQueryParams(
        {
          [AnalyticsQueryParams.TableColumnsV1]: serializedTableColumns,
          [AnalyticsQueryParams.TableMetric]: null,
          [AnalyticsQueryParams.TableMetricFilters]: null,
        },
        { skipHistory: true },
      );
    },
    [dispatch, setQueryParams],
  );

  const setTableAdditionalColumns = useCallback(
    (
      update:
        | readonly AnalyticsTableMetricColumn[]
        | ((
            previousColumns: readonly AnalyticsTableMetricColumn[],
          ) => readonly AnalyticsTableMetricColumn[]),
    ) => {
      const previousAdditionalColumns = state.tableColumns.slice(1);
      const nextAdditionalColumns =
        typeof update === 'function' ? update(previousAdditionalColumns) : update;
      if (nextAdditionalColumns === previousAdditionalColumns) {
        return;
      }
      const nextColumns = [...state.tableColumns.slice(0, 1), ...nextAdditionalColumns];
      setTableColumns(nextColumns);
    },
    [setTableColumns, state.tableColumns],
  );

  const setAnnotationOptions = useCallback(
    // `options.skipHistory` lets automatic corrections (not user actions)
    // write via `router.replace` instead of `router.push`, so they don't
    // create history entries the Back button can get stuck re-triggering.
    (annotations: readonly AnnotationOptions[], options?: SetQueryParamsOptions) => {
      const params = serializeExploreAnnotationParams(annotations);
      if (options) {
        setQueryParams(params, options);
        return;
      }
      setQueryParams(params);
    },
    [setQueryParams],
  );

  const isL7SmoothingDisabledFlag =
    state.chartTypeOverride !== null &&
    isL7SmoothingDisabled({
      selectedChartType: state.chartTypeOverride,
      granularity: state.granularity,
    });
  const isL7SmoothingEnabled =
    !isL7SmoothingDisabledFlag && state.smoothingOption === SmoothingOptionValue.L7MovingAverage;
  const tableAdditionalColumns = useMemo(() => state.tableColumns.slice(1), [state.tableColumns]);

  return {
    state,
    isTableModeFromUrl: seed.initialState.chartType === ChartType.Table,
    displayMetric,
    displaySourceMetrics,
    dateRangeOptions,
    hasUnsupportedSourceMetrics,
    hasSharedDateRanges,
    isGranularityExplicit,
    seedKey: seed.seedKey,
    smoothingOption: state.smoothingOption,
    setSmoothingOption,
    isL7SmoothingEnabled,
    overlayState,
    tableAdditionalColumns,
    setTableColumns,
    annotationOptions,
    setMetric,
    setCustomEventSource,
    setMetricWithGranularity,
    setComputedMetric,
    setChartType,
    setGranularity,
    setChartTypeWithGranularity,
    setDateRangeTypeWithGranularity,
    setCustomDateRangeWithGranularity,
    setOperationsToggle,
    setOverlayOption,
    setBenchmarkOverlayType,
    setComparisonOffset,
    setComparisonCustomStartDate,
    setTableAdditionalColumns,
    setAnnotationOptions,
  };
}
