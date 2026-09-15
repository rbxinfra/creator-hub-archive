import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2MetricGranularity,
  RAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { ChartConfiguratorChartType } from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import { ControlledChartConfiguratorActionType } from '@modules/experience-analytics-shared/chartConfigurator/controlledChartConfiguratorState';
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
import type { ExploreModeTableMetricColumn } from '@modules/experience-analytics-shared/components/chartConfigurator/chartConfiguratorTableColumns';
import useControlledChartConfiguratorDraft from '@modules/experience-analytics-shared/components/chartConfigurator/useControlledChartConfiguratorDraft';
import type { AnnotationOptions } from '@modules/experience-analytics-shared/constants/annotationConfig';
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
  deserializeExploreTableAdditionalColumnsParams,
  serializeExploreLaunchIntentCleanupParams,
  serializeExploreBenchmarkTypeParams,
  serializeExploreChartTypeGranularityParams,
  serializeExploreAnnotationParams,
  serializeExploreComparisonCustomStartDateParams,
  serializeExploreComparisonOffsetParams,
  serializeExploreCustomEventsSourceParams,
  serializeExploreMetricParams,
  serializeExploreOverlayParams,
  serializeExploreTableAdditionalColumnsParams,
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
type TableAdditionalColumnsUpdate =
  | readonly ExploreModeTableMetricColumn[]
  | ((
      previousColumns: readonly ExploreModeTableMetricColumn[],
    ) => readonly ExploreModeTableMetricColumn[]);

const getTableAdditionalColumnsDraftKey = (
  columns: readonly ExploreModeTableMetricColumn[],
): string =>
  JSON.stringify(
    columns.map(({ type, key, metric, filters }) => ({
      type,
      key,
      metric,
      filters: filters ?? null,
    })),
  );

const getTableAdditionalColumnsPersistenceKey = (
  columns: readonly ExploreModeTableMetricColumn[],
): string => JSON.stringify(serializeExploreTableAdditionalColumnsParams(columns));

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
  const seed = useMemo(
    () =>
      buildExploreControlledSeedFromUrlInput({
        queryMetric: queryParams[AnalyticsQueryParams.Metric],
        queryComputedMetric: queryParams[AnalyticsQueryParams.ComputedMetric],
        queryChartType: queryParams[AnalyticsQueryParams.ChartType],
        queryGranularity: queryParams[AnalyticsQueryParams.Granularity],
        queryBreakdown: queryParams[AnalyticsQueryParams.Breakdown],
        queryL7Smoothing: queryParams[ExploreL7SmoothingQueryKey],
        allowedMetrics,
        availableChartTypes,
        defaultGranularity,
        isMetricVariantChartStateEnabled,
      }),
    [
      allowedMetrics,
      availableChartTypes,
      defaultGranularity,
      isMetricVariantChartStateEnabled,
      queryParams,
    ],
  );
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
  const queryTableMetric = queryParams[AnalyticsQueryParams.TableMetric];
  const queryTableMetricFilters = queryParams[AnalyticsQueryParams.TableMetricFilters];
  const tableAdditionalColumnsUrlKey = useMemo(
    () =>
      JSON.stringify({
        allowedMetrics: [...allowedMetrics],
        queryTableMetric,
        queryTableMetricFilters,
      }),
    [allowedMetrics, queryTableMetric, queryTableMetricFilters],
  );
  const persistedTableAdditionalColumns = useMemo(
    () =>
      deserializeExploreTableAdditionalColumnsParams({
        queryTableMetric,
        queryTableMetricFilters,
        availableMetrics: allowedMetrics,
      }),
    [allowedMetrics, queryTableMetric, queryTableMetricFilters],
  );
  const [draftTableAdditionalColumns, setDraftTableAdditionalColumns] = useState(
    persistedTableAdditionalColumns,
  );
  const draftTableAdditionalColumnsRef = useRef(persistedTableAdditionalColumns);
  const tableAdditionalColumnsPersistenceKeyRef = useRef(
    getTableAdditionalColumnsPersistenceKey(persistedTableAdditionalColumns),
  );
  const [tableAdditionalColumnsUrlKeyState, setTableAdditionalColumnsUrlKeyState] = useState(
    tableAdditionalColumnsUrlKey,
  );
  useEffect(() => {
    draftTableAdditionalColumnsRef.current = draftTableAdditionalColumns;
    tableAdditionalColumnsPersistenceKeyRef.current = getTableAdditionalColumnsPersistenceKey(
      draftTableAdditionalColumns,
    );
  }, [draftTableAdditionalColumns]);
  const annotationOptions = useMemo(
    () =>
      deserializeExploreAnnotationParams({
        queryAnnotation: queryParams[AnalyticsQueryParams.Annotation],
        queryFilterAnnotation: queryParams[AnalyticsQueryParams.FilterAnnotation],
      }),
    [queryParams],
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
    initialState: seed.initialState,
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
  if (tableAdditionalColumnsUrlKeyState !== tableAdditionalColumnsUrlKey) {
    setTableAdditionalColumnsUrlKeyState(tableAdditionalColumnsUrlKey);
    setDraftTableAdditionalColumns([...persistedTableAdditionalColumns]);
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

  const setChartType = useCallback(
    (chartType: ChartConfiguratorChartType | null, options?: SetQueryParamsOptions) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetChartType, chartType });
      const params = { [AnalyticsQueryParams.ChartType]: chartType };
      if (options) {
        setQueryParams(params, options);
        return;
      }
      setQueryParams(params);
    },
    [dispatch, setQueryParams],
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
      setQueryParams(serializeExploreChartTypeGranularityParams({ chartType, granularity }));
    },
    [dispatch, setQueryParams],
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

  const setTableAdditionalColumns = useCallback(
    (update: TableAdditionalColumnsUpdate) => {
      const previousColumns = draftTableAdditionalColumnsRef.current;
      const columns = typeof update === 'function' ? update(previousColumns) : update;
      if (columns === previousColumns) {
        return;
      }
      if (
        getTableAdditionalColumnsDraftKey(columns) ===
        getTableAdditionalColumnsDraftKey(previousColumns)
      ) {
        return;
      }
      const nextColumns = [...columns];
      draftTableAdditionalColumnsRef.current = nextColumns;
      setDraftTableAdditionalColumns(nextColumns);

      const nextSerializedColumns = serializeExploreTableAdditionalColumnsParams(nextColumns);
      const nextPersistenceKey = JSON.stringify(nextSerializedColumns);
      if (nextPersistenceKey === tableAdditionalColumnsPersistenceKeyRef.current) {
        return;
      }
      tableAdditionalColumnsPersistenceKeyRef.current = nextPersistenceKey;
      setQueryParams(nextSerializedColumns, { skipHistory: true });
    },
    [setQueryParams],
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

  return {
    state,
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
    tableAdditionalColumns: draftTableAdditionalColumns,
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
