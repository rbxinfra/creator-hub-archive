'use memo';

import { useCallback, useMemo, useState } from 'react';
import {
  RAQIV2AggregationType,
  RAQIV2Dimension,
  RAQIV2PercentileType,
  RAQIV2UIPseudoDimension,
  type RAQIV2DateRangeType,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import type { FormattedText } from '@modules/analytics-translations/types';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { AnalyticsDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import type {
  ChartResource as RAQIV2ChartResource,
  TQueryFilter,
} from '@modules/clients/analytics/analyticsRAQIShared';
import { isValidArrayEnumValue, isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { ChartConfiguratorChartType } from '../../chartConfigurator/ChartConfiguratorChartTypes';
import {
  getChartConfiguratorFilterOnlyDimensions,
  getChartConfiguratorSourceFilterDimensionsByMetric,
  getMetricSupportedDimensions,
  getSharedChartConfiguratorDimensions,
  toSelectableBreakdownDimension,
  toSelectableBreakdownDimensions,
  withoutSupersededDimensions,
} from '../../chartConfigurator/ChartConfiguratorDimensions';
import type { TChartConfiguratorMetrics } from '../../chartConfigurator/chartConfiguratorMetricsConfig';
import {
  ControlledChartConfiguratorActionType,
  normalizePersistedComputedMetric,
  resolveGranularitySelection,
  selectSupportedChartType,
  type ControlledChartConfiguratorGranularitySelection,
  type ControlledChartConfiguratorInitialState,
} from '../../chartConfigurator/controlledChartConfiguratorState';
import { getMetricForL7Smoothing } from '../../chartConfigurator/l7MetricMapping';
import type {
  ComparisonCustomStartDateValue,
  ComparisonOffsetValue,
} from '../../chartConfigurator/overlayUrlParams';
import { isComputedMetricAllowedForChartConfigurator } from '../../chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import {
  SmoothingOptionValue,
  type SmoothingOption,
} from '../../chartConfigurator/smoothingOptions';
import { useActiveMetricForQuery } from '../../chartConfigurator/useActiveMetricForQuery';
import getAnalyticsMetricDisplayConfig, {
  isNumericUIMetric,
} from '../../constants/AnalyticsMetricDisplayConfig';
import { getL7SmoothingDisabledReason } from '../../exploreMode/l7SmoothingEligibility';
import useCurrentChartContext from '../../exploreMode/useCurrentChartContext';
import type { BenchmarkOverlayType } from '../../hooks/useAnalyticsBenchmarks';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import useStableArray from '../../hooks/useStableArray';
import {
  getFilterValueForDimension,
  type UIFilters,
} from '../../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import type { ComputedMetric } from '../../types/ComputedMetric';
import { getUIMetricFromAtomicMetricLike, isComputedMetric } from '../../types/ComputedMetric';
import type RAQIV2ChartSpec from '../../types/RAQIV2ChartSpec';
import type RAQIV2TableContext from '../../types/RAQIV2TableContext';
import getReferencedComputedMetricSources from '../../utils/computedMetrics/getReferencedComputedMetricSources';
import computeRAQIV2SpecOverride from '../../utils/computeRAQIV2SpecOverride';
import extractPseudoDimensionsFromFilters, {
  hasPseudoDimensionValues,
} from '../../utils/extractPseudoDimensionsFromFilters';
import type { TUIGranularity } from '../../utils/seriesGranularities';
import getDimensionRenderer from '../getDimensionRenderer';
import type { AnalyticsTableMetricColumn } from '../RAQIV2/table/AnalyticsTableMetricColumn';
import buildAnalyticsTableConfig from '../RAQIV2/table/buildAnalyticsTableConfig';
import buildTableMetricColumnInputs from '../RAQIV2/table/buildTableMetricColumnInputs';
import type { OverlayOption } from './ChartConfiguratorOverlaysControl';
import type {
  ChartConfiguratorEmptyStateReason,
  ChartConfiguratorPreviewTableOptions,
} from './ChartConfiguratorPreview';
import type {
  ChartConfiguratorSidebarAction,
  ChartConfiguratorSidebarProps,
} from './ChartConfiguratorSidebarModelTypes';
import { assertUnhandledSidebarAction } from './ChartConfiguratorSidebarModelTypes';
import { MAX_BREAKDOWNS } from './components/ChartConfiguratorBreakdownControl';
import { buildSeededComputedMetricFromSimple } from './computedMetricUrlOwnership';
import {
  isCustomEventsQueryReady,
  useChartConfiguratorSourceSelection,
} from './useChartConfiguratorSourceSelection';
import useControlledChartConfiguratorDraft, {
  type ControlledChartConfiguratorDraft,
} from './useControlledChartConfiguratorDraft';

// Stable empty default so the breakdown seeding effect does not treat "no seeded
// breakdown" as a changing dependency on every render.
const EMPTY_BREAKDOWN_DIMENSIONS: readonly string[] = [];

function toCustomEventQueryFilters(filters: UIFilters): readonly TQueryFilter[] {
  // Custom-event controls only write RAQI dimensions (`CustomEventName`) and
  // metric-fanout pseudo-dimensions (`AggregationType`). Keep the conversion at
  // this source-owned boundary instead of weakening UIFilters globally.
  const queryFilters: TQueryFilter[] = [];
  filters.forEach((filter) => {
    if (filter.dimension === RAQIV2Dimension.CustomEventName) {
      queryFilters.push({ dimension: filter.dimension, values: [...filter.values] });
      return;
    }
    if (filter.dimension === RAQIV2UIPseudoDimension.AggregationType) {
      const values = filter.values.filter((value) =>
        isValidEnumValue(RAQIV2AggregationType, value),
      );
      if (values.length > 0) {
        queryFilters.push({ dimension: filter.dimension, values });
      }
      return;
    }
    if (filter.dimension === RAQIV2UIPseudoDimension.PercentileType) {
      const values = filter.values.filter((value) => isValidEnumValue(RAQIV2PercentileType, value));
      if (values.length > 0) {
        queryFilters.push({ dimension: filter.dimension, values });
      }
    }
  });
  return queryFilters;
}

/**
 * Extracts per-tile filter dimensions (Place, Country, Locale, etc.) from the
 * configurator's working filters, excluding `CustomEventName` and pseudo-dimensions
 * which are handled by `toCustomEventQueryFilters` and the metric variant respectively.
 * These flow into the preview's `chartContext.filter` so the user sees per-tile
 * filters applied before saving.
 */
function toTileQueryFilters(filters: UIFilters): readonly TQueryFilter[] {
  return filters.flatMap((filter) => {
    if (
      filter.dimension === RAQIV2Dimension.CustomEventName ||
      filter.dimension === RAQIV2UIPseudoDimension.AggregationType ||
      filter.dimension === RAQIV2UIPseudoDimension.PercentileType
    ) {
      return [];
    }
    if (!isValidEnumValue(RAQIV2Dimension, filter.dimension)) {
      return [];
    }
    return [{ dimension: filter.dimension, values: [...filter.values] }];
  });
}

export type { ControlledChartConfiguratorInitialState } from '../../chartConfigurator/controlledChartConfiguratorState';
export { buildControlledChartConfiguratorInitialState } from '../../chartConfigurator/controlledChartConfiguratorState';

/**
 * Inputs for the shared controlled configurator adapter.
 *
 * The pure reducer owns draft state, while this hook binds that state to
 * analytics providers, translations, chart context, and sidebar props. Callers can
 * pass `seedKey` when editing a different persisted entity.
 */
export type UseControlledChartConfiguratorArgs = {
  readonly allowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly resource: RAQIV2ChartResource;
  readonly dateRange: Pick<AnalyticsDateRangeBundle, 'startDate' | 'endDate'>;
  readonly initialState?: ControlledChartConfiguratorInitialState;
  readonly seedKey?: string;
};

export type UseControlledChartConfiguratorFromDraftArgs = {
  readonly draft: ControlledChartConfiguratorDraft;
  readonly resource: RAQIV2ChartResource;
  readonly dateRange: Pick<AnalyticsDateRangeBundle, 'startDate' | 'endDate'>;
};

/**
 * Minimal render model for chart previews. The hook derives data/spec state,
 * while each product surface owns preview chrome and sizing policy.
 */
export type ControlledChartConfiguratorPreview = {
  readonly chartSpec: RAQIV2ChartSpec | null;
  readonly displayMetric: TChartConfiguratorMetrics | null;
  readonly selectedChartType: ChartConfiguratorChartType;
  readonly computedMetricChartTitleLabel: string | undefined;
  readonly granularitySelection: ControlledChartConfiguratorGranularitySelection;
  readonly overlayOption: OverlayOption;
  readonly benchmarkType: BenchmarkOverlayType | null;
  readonly comparisonOffset: ComparisonOffsetValue;
  readonly comparisonCustomStartDate: ComparisonCustomStartDateValue;
  readonly tableOptions?: ChartConfiguratorPreviewTableOptions;
  readonly emptyStateReason?: ChartConfiguratorEmptyStateReason;
  readonly titleOptions: {
    readonly customEventName: string | undefined;
    readonly formatAsL7Smoothed: boolean;
  };
};

export type UseControlledChartConfiguratorResult = {
  readonly sidebarProps: ChartConfiguratorSidebarProps;
  readonly metric: TChartConfiguratorMetrics | null;
  readonly computedMetric: ComputedMetric | null;
  readonly selectedChartType: ChartConfiguratorChartType;
  readonly breakdownDimensions: readonly TRAQIV2Dimension[];
  /**
   * First seeded/selected breakdown dimension, or `undefined` when none.
   * Convenience projection of `breakdownDimensions[0]`. Persist
   * `breakdownDimensions` when saving so additional selections and order
   * are not dropped.
   */
  readonly breakdownDimension: TRAQIV2Dimension | undefined;
  readonly granularity: TUIGranularity;
  readonly effectiveGranularity: TUIGranularity;
  readonly granularitySelection: ControlledChartConfiguratorGranularitySelection;
  readonly dateRangeOptions: readonly RAQIV2DateRangeType[];
  /** Smoothing selection (seeded + user-edited) for persistence by callers. */
  readonly smoothingOption: SmoothingOption;
  /** Smoothing selection after chart-type/granularity eligibility coercion. */
  readonly persistedSmoothingOption: SmoothingOption;
  /**
   * Overlay/benchmark selection. The shared hook tracks these as draft state so
   * editor surfaces can hydrate and persist them; surfaces that do not enable
   * overlay controls leave them at their seeded defaults (`'none'` / `null`).
   */
  readonly overlayOption: OverlayOption;
  readonly benchmarkType: BenchmarkOverlayType | null;
  readonly comparisonOffset: ComparisonOffsetValue;
  readonly comparisonCustomStartDate: ComparisonCustomStartDateValue;
  readonly customEventFilters: UIFilters;
  /** Complete ordered table model; authoritative while chart type is Table. */
  readonly tableColumns: readonly AnalyticsTableMetricColumn[];
  readonly chartPreview: ControlledChartConfiguratorPreview;
};

/**
 * Resolves seeded breakdown dimensions against the dimensions available for the
 * active metric: drops unknown/unsupported values, removes duplicates while
 * preserving order, and clamps to the same `MAX_BREAKDOWNS` cap the breakdown
 * control enforces in the UI.
 */
function resolveBreakdownDimensions(
  requestedDimensions: readonly string[] | null | undefined,
  dimensions: readonly TRAQIV2Dimension[],
): TRAQIV2Dimension[] {
  if (!requestedDimensions?.length) {
    return [];
  }
  const seen = new Set<string>();
  const resolved: TRAQIV2Dimension[] = [];
  for (const requested of requestedDimensions) {
    if (
      !isValidEnumValue(RAQIV2Dimension, requested) &&
      !isValidEnumValue(RAQIV2UIPseudoDimension, requested)
    ) {
      continue;
    }
    const selectable = toSelectableBreakdownDimension(requested);
    if (seen.has(selectable) || !isValidArrayEnumValue(dimensions, selectable)) {
      continue;
    }
    seen.add(selectable);
    resolved.push(selectable);
    if (resolved.length === MAX_BREAKDOWNS) {
      break;
    }
  }
  return resolved;
}

/**
 * React adapter for add/edit-style configurator surfaces (custom dashboard chart
 * editor today). Explore Mode uses the same reducer through its URL-sync
 * adapter, while this hook owns non-URL editor state for saved chart flows.
 *
 * This hook translates reducer state into `ChartConfiguratorSidebar` props and a
 * preview chart spec. It does not save dashboards, mutate routes, or decide
 * product-level chart type policy; those decisions belong to the caller.
 *
 * Hosts that must put metric `dateRangeOptions` onto page-config
 * `supportedRanges` before the date-range provider mounts should call
 * {@link useControlledChartConfiguratorDraft} above the provider and pass the
 * draft into {@link useControlledChartConfiguratorFromDraft}.
 */
export function useControlledChartConfiguratorFromDraft({
  draft,
  resource,
  dateRange,
}: UseControlledChartConfiguratorFromDraftArgs): UseControlledChartConfiguratorResult {
  const { translate } = useRAQIV2TranslationDependencies();
  const {
    seedKey,
    initialState,
    stableAllowedMetrics,
    state,
    dispatch,
    metric,
    computedMetric,
    executionMetric,
    displaySourceMetrics,
    displayMetric,
    dateRangeOptions,
    setMetric: setDraftMetric,
    setComputedMetric,
  } = draft;
  const {
    chartTypeOverride,
    granularity,
    isOperationsToggleOn,
    operationsDraftMetric,
    smoothingOption,
    overlayOption,
    benchmarkType,
    comparisonOffset,
    comparisonCustomStartDate,
    customEventFilters,
    tableColumns: stateTableColumns,
  } = state;

  const {
    activeMetricForQuery,
    isActiveMetricComputed,
    effectiveComputedMetric,
    computedMetricChartTitleLabel,
  } = useActiveMetricForQuery({
    executionMetric,
    computedMetric,
    operationsDraftMetric,
    isOperationsToggleOn,
  });

  const dimensions = useMemo(
    () => getSharedChartConfiguratorDimensions(displaySourceMetrics),
    [displaySourceMetrics],
  );
  const rawSelectableBreakdownDimensions = useMemo(() => {
    const filterOnly = getChartConfiguratorFilterOnlyDimensions(chartTypeOverride);
    const includeItemSku =
      chartTypeOverride === ChartType.Table &&
      stateTableColumns.every((column) => {
        if (!column.metric) {
          return true;
        }
        if (column.type === 'metric') {
          return getMetricSupportedDimensions(column.metric).includes(RAQIV2Dimension.ItemSku);
        }
        const sources = getReferencedComputedMetricSources(column.metric);
        return (
          sources.length > 0 &&
          sources.every(({ metric: sourceMetric }) =>
            getMetricSupportedDimensions(getUIMetricFromAtomicMetricLike(sourceMetric)).includes(
              RAQIV2Dimension.ItemSku,
            ),
          )
        );
      });
    const breakdownDimensions = includeItemSku
      ? getSharedChartConfiguratorDimensions(displaySourceMetrics, { includeItemSku })
      : dimensions;
    return toSelectableBreakdownDimensions(breakdownDimensions).filter(
      (dimension) => !filterOnly.includes(dimension),
    );
  }, [chartTypeOverride, dimensions, displaySourceMetrics, stateTableColumns]);
  const selectableBreakdownDimensions = useStableArray(rawSelectableBreakdownDimensions);

  // Breakdown is intentionally hook-local state rather than part of
  // `controlledChartConfiguratorReducer`. That reducer is shared with Explore
  // Mode, which sources breakdown from the URL (`AnalyticsQueryParams.Breakdown`)
  // and never stores it in reducer state; pushing breakdown into the reducer
  // would add a field that surface ignores. Breakdown also has to be resolved
  // against the derived, metric-dependent `dimensions` (see the re-seed logic
  // below) that the pure reducer has no access to, so the hook owns that
  // resolution while the reducer stays URL/derivation-agnostic.
  //
  // `useStableArray` keeps the dependency referentially stable while the seeded
  // contents are unchanged, so rebuilding an equivalent `initialState` does not
  // re-seed and wipe in-progress breakdown edits (mirrors the seedKey guard).
  const stableInitialBreakdownDimensions = useStableArray(
    initialState?.breakdownDimensions ?? EMPTY_BREAKDOWN_DIMENSIONS,
  );
  const [breakdown, setBreakdownState] = useState<readonly TRAQIV2Dimension[]>(() =>
    resolveBreakdownDimensions(stableInitialBreakdownDimensions, selectableBreakdownDimensions),
  );
  const setBreakdown = useCallback(
    (nextBreakdown: TRAQIV2Dimension[]) => {
      setBreakdownState(resolveBreakdownDimensions(nextBreakdown, selectableBreakdownDimensions));
    },
    [selectableBreakdownDimensions],
  );
  const breakdownOptionDimensions = useMemo(
    () => withoutSupersededDimensions(selectableBreakdownDimensions, breakdown),
    [breakdown, selectableBreakdownDimensions],
  );

  // Re-seed from the tile seed when the metric dimensions or seed change.
  // Chart-type changes only swap the filter-only list (PercentileType on Area),
  // so keep the current selection and drop dimensions that are no longer
  // selectable. Comparing `selectableBreakdownDimensions` here used to wipe a
  // freshly picked Place whenever the user switched Spline to Column.
  // Using the "adjusting state during render" pattern (React docs:
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)
  // instead of a `useEffect` to avoid cascading renders.
  const [lastSeedKey, setLastSeedKey] = useState(seedKey);
  const [lastDimensions, setLastDimensions] = useState(dimensions);
  const [lastSelectableBreakdownDimensions, setLastSelectableBreakdownDimensions] = useState(
    selectableBreakdownDimensions,
  );
  const [lastInitialBreakdownDimensions, setLastInitialBreakdownDimensions] = useState(
    stableInitialBreakdownDimensions,
  );
  const shouldReseedBreakdownFromInitial =
    seedKey !== lastSeedKey ||
    dimensions !== lastDimensions ||
    stableInitialBreakdownDimensions !== lastInitialBreakdownDimensions;
  const selectableBreakdownDimensionsChanged =
    selectableBreakdownDimensions !== lastSelectableBreakdownDimensions;
  if (shouldReseedBreakdownFromInitial || selectableBreakdownDimensionsChanged) {
    setLastSeedKey(seedKey);
    setLastDimensions(dimensions);
    setLastSelectableBreakdownDimensions(selectableBreakdownDimensions);
    setLastInitialBreakdownDimensions(stableInitialBreakdownDimensions);
    setBreakdownState(
      resolveBreakdownDimensions(
        shouldReseedBreakdownFromInitial ? stableInitialBreakdownDimensions : breakdown,
        selectableBreakdownDimensions,
      ),
    );
  }

  const chartContextFromProvider = useCurrentChartContext({
    resource,
    dimensions,
    metric: displayMetric,
    constraintMetrics: displaySourceMetrics,
  });

  const requestedChartContext = useMemo(
    () => ({
      ...chartContextFromProvider,
      breakdown,
      granularity,
    }),
    [breakdown, chartContextFromProvider, granularity],
  );

  const granularitySelection = useMemo(
    () =>
      resolveGranularitySelection({
        metrics: displaySourceMetrics,
        requestedGranularity: granularity,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        breakdown: requestedChartContext.breakdown,
      }),
    [
      dateRange.endDate,
      dateRange.startDate,
      displaySourceMetrics,
      granularity,
      requestedChartContext.breakdown,
    ],
  );

  const setMetric = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null) => {
      if (nextMetric) {
        const selection = resolveGranularitySelection({
          metrics: [nextMetric],
          requestedGranularity: granularity,
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
          breakdown,
        });
        if (!selection.isRequestedGranularitySupported) {
          dispatch({
            type: ControlledChartConfiguratorActionType.CoerceGranularity,
            granularity: selection.effectiveGranularity,
          });
        }
      }
      setDraftMetric(nextMetric);
    },
    [breakdown, dateRange.endDate, dateRange.startDate, dispatch, granularity, setDraftMetric],
  );

  const tileQueryFilters = useMemo(
    () => toTileQueryFilters(customEventFilters),
    [customEventFilters],
  );

  const effectiveChartContext = useMemo(
    () => ({
      ...requestedChartContext,
      granularity: granularitySelection.effectiveGranularity,
      ...(tileQueryFilters.length > 0
        ? { filter: [...(requestedChartContext.filter ?? []), ...tileQueryFilters] }
        : {}),
    }),
    [granularitySelection.effectiveGranularity, requestedChartContext, tileQueryFilters],
  );

  // The sidebar control always shows the coerced (effective) granularity so the
  // dropdown matches the rendered chart. Metric selection commits that fallback;
  // URL/reducer state can still retain an unsupported request from other changes.
  // Computed charts additionally surface a notice (shouldShowUnsupportedGranularityWarning)
  // explaining that the requested interval isn't shared by the source metrics.
  const sidebarChartContext = effectiveChartContext;

  const { selectedChartType, availableChartTypes, supportedChartTypes, chartTypeSupport } = useMemo(
    () =>
      selectSupportedChartType({
        chartTypeOverride,
        displayMetric,
        defaultChartType: initialState?.chartType ?? undefined,
        isL7SmoothingEnabled: smoothingOption === SmoothingOptionValue.L7MovingAverage,
        granularity: granularitySelection.effectiveGranularity,
      }),
    [
      chartTypeOverride,
      displayMetric,
      granularitySelection.effectiveGranularity,
      initialState?.chartType,
      smoothingOption,
    ],
  );
  const l7SmoothingDisabledReason = useMemo(
    () =>
      getL7SmoothingDisabledReason({
        selectedChartType,
        granularity: granularitySelection.effectiveGranularity,
      }),
    [granularitySelection.effectiveGranularity, selectedChartType],
  );
  const isL7SmoothingDisabled = l7SmoothingDisabledReason !== null;
  const persistedSmoothingOption = isL7SmoothingDisabled
    ? SmoothingOptionValue.None
    : smoothingOption;

  const availableMetrics = useMemo(() => [...stableAllowedMetrics], [stableAllowedMetrics]);
  const sourceFilterDimensionsByMetric = useMemo(
    () => getChartConfiguratorSourceFilterDimensionsByMetric(availableMetrics),
    [availableMetrics],
  );
  const onCustomEventFiltersChange = useCallback(
    (filters: UIFilters) => {
      dispatch({
        type: ControlledChartConfiguratorActionType.SetCustomEventFilters,
        filters,
      });
    },
    [dispatch],
  );
  const sourceSelection = useChartConfiguratorSourceSelection({
    metric,
    setMetric,
    availableMetrics,
    translate,
    filters: customEventFilters,
  });
  const { handleSourceChange } = sourceSelection;

  const setChartTypeWithGranularity = useCallback(
    (type: ChartConfiguratorChartType | null, nextGranularity: TUIGranularity) => {
      if (type) {
        dispatch({
          type: ControlledChartConfiguratorActionType.SetChartTypeWithGranularity,
          chartType: type,
          granularity: nextGranularity,
        });
        return;
      }
      dispatch({
        type: ControlledChartConfiguratorActionType.SetGranularity,
        granularity: nextGranularity,
      });
    },
    [dispatch],
  );

  const onChartTypeChange = useCallback(
    (chartType: ChartConfiguratorChartType) => {
      dispatch({ type: ControlledChartConfiguratorActionType.SetChartType, chartType });
    },
    [dispatch],
  );

  const resolvedMetricForQuery = useMemo(() => {
    if (!activeMetricForQuery) {
      return null;
    }
    if (isComputedMetric(activeMetricForQuery)) {
      const { l7Smoothing: _l7Smoothing, ...withoutL7Smoothing } = activeMetricForQuery;
      return !isL7SmoothingDisabled && smoothingOption === SmoothingOptionValue.L7MovingAverage
        ? { ...withoutL7Smoothing, l7Smoothing: true }
        : withoutL7Smoothing;
    }
    const activeUIMetric = getUIMetricFromAtomicMetricLike(activeMetricForQuery);
    if (!isNumericUIMetric(activeUIMetric)) {
      return null;
    }
    const selectedCustomEventName = getFilterValueForDimension(
      customEventFilters,
      RAQIV2Dimension.CustomEventName,
      null,
    );
    const customEventQueryFilters = toCustomEventQueryFilters(customEventFilters);
    const { pseudoDimensionValues } = extractPseudoDimensionsFromFilters(
      customEventQueryFilters,
      activeUIMetric,
    );
    return getMetricForL7Smoothing(
      activeUIMetric,
      !isL7SmoothingDisabled && smoothingOption === SmoothingOptionValue.L7MovingAverage,
      {
        ...(selectedCustomEventName ? { customEventName: selectedCustomEventName } : {}),
        ...(hasPseudoDimensionValues(pseudoDimensionValues) ? { pseudoDimensionValues } : {}),
      },
    );
  }, [activeMetricForQuery, customEventFilters, isL7SmoothingDisabled, smoothingOption]);

  const isCustomEventsPreviewReady = isCustomEventsQueryReady(
    sourceSelection.isCustomEventsMode,
    metric,
    customEventFilters,
  );
  const selectedCustomEventNameForTitle =
    sourceSelection.isCustomEventsMode && displayMetric
      ? (getFilterValueForDimension(
          customEventFilters,
          RAQIV2Dimension.CustomEventName,
          null,
        )?.trim() ?? undefined)
      : undefined;

  const chartSpec = useMemo((): RAQIV2ChartSpec | null => {
    if (!resolvedMetricForQuery || !displayMetric || !isCustomEventsPreviewReady) {
      return null;
    }
    const exploreModeSpecOverride =
      !isActiveMetricComputed && displayMetric
        ? getAnalyticsMetricDisplayConfig(displayMetric).exploreModeSpecOverride
        : undefined;
    const spec = {
      ...(exploreModeSpecOverride
        ? computeRAQIV2SpecOverride(effectiveChartContext, exploreModeSpecOverride)
        : effectiveChartContext),
      metric: resolvedMetricForQuery,
    };
    const filterOnlyDimensions = getChartConfiguratorFilterOnlyDimensions(selectedChartType);
    if (spec.breakdown?.length) {
      spec.breakdown = toSelectableBreakdownDimensions(spec.breakdown).filter(
        (dim) => !filterOnlyDimensions.includes(dim),
      );
    }
    return spec;
  }, [
    displayMetric,
    effectiveChartContext,
    isCustomEventsPreviewReady,
    isActiveMetricComputed,
    resolvedMetricForQuery,
    selectedChartType,
  ]);

  const isTableMode = selectedChartType === ChartType.Table;
  const tableColumns = useMemo<AnalyticsTableMetricColumn[]>(
    () => [...stateTableColumns],
    [stateTableColumns],
  );

  const tableOptions = useMemo(() => {
    if (!isTableMode) {
      return undefined;
    }
    const isL7SmoothingEnabled =
      !isL7SmoothingDisabled && smoothingOption === SmoothingOptionValue.L7MovingAverage;
    const metricColumns = buildTableMetricColumnInputs(
      tableColumns,
      isL7SmoothingEnabled,
      effectiveChartContext.filter,
    );
    const context: RAQIV2TableContext = {
      resource: effectiveChartContext.resource,
      timeSpec: effectiveChartContext.timeSpec,
      breakdown: effectiveChartContext.breakdown ?? [],
      granularity: effectiveChartContext.granularity,
      filter: effectiveChartContext.filter ?? [],
    };
    const config = buildAnalyticsTableConfig({
      tableKey: 'chart-configurator-preview-table',
      breakdown: effectiveChartContext.breakdown ?? [],
      metricColumns,
      pageLevelFilter: effectiveChartContext.filter,
      granularity: effectiveChartContext.granularity,
    });
    return config ? { config, context } : { config: null };
  }, [effectiveChartContext, isL7SmoothingDisabled, isTableMode, smoothingOption, tableColumns]);

  const getBreakdownLabel = useCallback(
    (dimension: TRAQIV2Dimension): FormattedText => translate(getDimensionRenderer(dimension).name),
    [translate],
  );

  const setComputedMetricForSidebar = useCallback(
    (nextComputedMetric: ComputedMetric | null) => {
      if (nextComputedMetric === null) {
        dispatch({
          type: ControlledChartConfiguratorActionType.SetOperationsDraft,
          operationsDraftMetric: null,
        });
        setComputedMetric(null);
        return;
      }
      const isAllowed = isComputedMetricAllowedForChartConfigurator({
        computedMetric: nextComputedMetric,
        allowedMetrics: stableAllowedMetrics,
      });
      if (!isAllowed) {
        dispatch({
          type: ControlledChartConfiguratorActionType.SetOperationsDraft,
          operationsDraftMetric: null,
        });
        setComputedMetric(null);
        return;
      }
      dispatch({
        type: ControlledChartConfiguratorActionType.SetOperationsDraft,
        operationsDraftMetric: nextComputedMetric,
      });
      setComputedMetric(nextComputedMetric);
    },
    [dispatch, setComputedMetric, stableAllowedMetrics],
  );

  const handleOperationsToggleChange = useCallback(
    (enabled: boolean) => {
      if (enabled === isOperationsToggleOn) {
        return;
      }
      dispatch({
        type: ControlledChartConfiguratorActionType.SetOperationsToggle,
        enabled,
        seededComputedMetric: metric
          ? buildSeededComputedMetricFromSimple(
              metric,
              customEventFilters,
              toCustomEventQueryFilters(customEventFilters),
            )
          : null,
      });
    },
    [customEventFilters, dispatch, isOperationsToggleOn, metric],
  );

  const onGranularityChange = useCallback(
    (nextGranularity: TUIGranularity) => {
      dispatch({
        type: ControlledChartConfiguratorActionType.SetGranularity,
        granularity: nextGranularity,
      });
    },
    [dispatch],
  );

  const onSmoothingChange = useCallback(
    (nextSmoothingOption: SmoothingOption) => {
      dispatch({
        type: ControlledChartConfiguratorActionType.SetSmoothingOption,
        smoothingOption: nextSmoothingOption,
      });
    },
    [dispatch],
  );

  const dispatchSidebarAction = useCallback(
    (action: ChartConfiguratorSidebarAction) => {
      switch (action.type) {
        case 'select-metric':
          setMetric(action.metric);
          return;
        case 'set-computed-metric':
          setComputedMetricForSidebar(action.computedMetric);
          return;
        case 'toggle-operations':
          handleOperationsToggleChange(action.isOn);
          return;
        case 'select-chart-type':
          onChartTypeChange(action.chartType);
          return;
        case 'select-chart-type-with-granularity':
          setChartTypeWithGranularity(action.chartType, action.granularity);
          return;
        case 'select-granularity':
          onGranularityChange(action.granularity);
          return;
        case 'set-breakdown':
          setBreakdown(action.breakdown);
          return;
        case 'set-smoothing-option':
          onSmoothingChange(action.smoothingOption);
          return;
        case 'set-source-filter':
          handleSourceChange(action.sourceFilter);
          return;
        case 'set-custom-event-filters':
          onCustomEventFiltersChange(action.filters);
          return;
        case 'set-table-columns': {
          dispatch({
            type: ControlledChartConfiguratorActionType.SetTableColumns,
            tableColumns: action.tableColumns,
          });
          return;
        }
        case 'set-overlay-option':
          dispatch({
            type: ControlledChartConfiguratorActionType.SetOverlayOption,
            overlayOption: action.overlayOption,
          });
          return;
        case 'set-benchmark-type':
          dispatch({
            type: ControlledChartConfiguratorActionType.SetBenchmarkType,
            benchmarkType: action.benchmarkType,
          });
          return;
        case 'set-comparison-offset':
          dispatch({
            type: ControlledChartConfiguratorActionType.SetComparisonOffset,
            comparisonOffset: action.comparisonOffset,
          });
          return;
        case 'set-comparison-custom-start-date':
          dispatch({
            type: ControlledChartConfiguratorActionType.SetComparisonCustomStartDate,
            comparisonCustomStartDate: action.comparisonCustomStartDate,
          });
          return;
        default:
          assertUnhandledSidebarAction(action);
      }
    },
    [
      dispatch,
      handleOperationsToggleChange,
      onChartTypeChange,
      onCustomEventFiltersChange,
      onGranularityChange,
      onSmoothingChange,
      setBreakdown,
      setChartTypeWithGranularity,
      setComputedMetricForSidebar,
      setMetric,
      handleSourceChange,
    ],
  );

  const sidebarProps = useMemo<ChartConfiguratorSidebarProps>(
    () => ({
      variant: 'inline',
      dispatch: dispatchSidebarAction,
      metricControls: isOperationsToggleOn
        ? {
            mode: 'operations',
            metric,
            computedMetric: effectiveComputedMetric,
            availableMetrics,
            constraintMetrics: displaySourceMetrics,
            sourceFilterResource: resource,
            sourceFilterDimensionsByMetric,
          }
        : sourceSelection.isCustomEventsMode
          ? {
              mode: 'custom-events',
              metric,
              computedMetric: effectiveComputedMetric,
              availableMetrics,
              constraintMetrics: displaySourceMetrics,
              sourceFilter: sourceSelection.sourceFilter,
              customEventResource: resource,
              sourceFilterResource: resource,
              sourceFilterDimensionsByMetric,
              filters: customEventFilters,
            }
          : {
              mode: 'metric',
              metric,
              computedMetric: effectiveComputedMetric,
              availableMetrics,
              constraintMetrics: displaySourceMetrics,
              sourceFilter: sourceSelection.sourceFilter,
              filteredMetrics: sourceSelection.filteredMetrics,
              sourceFilterResource: resource,
              sourceFilterDimensionsByMetric,
            },
      chartControls: {
        chartType: selectedChartType,
        availableChartTypes,
        supportedChartTypes,
        chartTypeSupport,
      },
      granularityControls: {
        chartContext: sidebarChartContext,
        granularitySelection,
      },
      breakdownControls: {
        breakdownDimensions: breakdownOptionDimensions,
        breakdown,
        getBreakdownLabel,
      },
      smoothingControls: {
        smoothingOption,
        isL7SmoothingDisabled,
        l7SmoothingDisabledReason,
      },
      overlayControls: { isEnabled: false },
      tableControls: isTableMode
        ? {
            mode: 'table',
            tableColumns,
          }
        : { mode: 'chart' },
    }),
    [
      availableChartTypes,
      availableMetrics,
      breakdown,
      breakdownOptionDimensions,
      chartTypeSupport,
      customEventFilters,
      displaySourceMetrics,
      dispatchSidebarAction,
      effectiveComputedMetric,
      getBreakdownLabel,
      granularitySelection,
      isL7SmoothingDisabled,
      isOperationsToggleOn,
      isTableMode,
      l7SmoothingDisabledReason,
      metric,
      resource,
      selectedChartType,
      sidebarChartContext,
      smoothingOption,
      sourceFilterDimensionsByMetric,
      sourceSelection.filteredMetrics,
      sourceSelection.isCustomEventsMode,
      sourceSelection.sourceFilter,
      supportedChartTypes,
      tableColumns,
    ],
  );

  const chartPreviewTitleOptions = useMemo(
    () => ({
      customEventName: selectedCustomEventNameForTitle,
      formatAsL7Smoothed: persistedSmoothingOption === SmoothingOptionValue.L7MovingAverage,
    }),
    [persistedSmoothingOption, selectedCustomEventNameForTitle],
  );

  return {
    sidebarProps,
    metric,
    computedMetric: normalizePersistedComputedMetric(
      effectiveComputedMetric,
      isOperationsToggleOn,
      persistedSmoothingOption,
    ),
    selectedChartType,
    breakdownDimensions: breakdown,
    breakdownDimension: breakdown[0],
    granularity,
    effectiveGranularity: granularitySelection.effectiveGranularity,
    granularitySelection,
    dateRangeOptions,
    smoothingOption,
    persistedSmoothingOption,
    overlayOption,
    benchmarkType,
    comparisonOffset,
    comparisonCustomStartDate,
    customEventFilters,
    tableColumns,
    chartPreview: {
      chartSpec,
      displayMetric,
      selectedChartType,
      computedMetricChartTitleLabel,
      granularitySelection,
      overlayOption,
      benchmarkType,
      comparisonOffset,
      comparisonCustomStartDate,
      tableOptions,
      emptyStateReason: !displayMetric
        ? 'missing-metric'
        : sourceSelection.isCustomEventsMode && !isCustomEventsPreviewReady
          ? 'missing-custom-event'
          : undefined,
      titleOptions: chartPreviewTitleOptions,
    },
  };
}

/**
 * Default controlled-configurator adapter for hosts that do not need to lift
 * metric date-range intersection above the analytics date-range provider.
 */
export default function useControlledChartConfigurator({
  allowedMetrics,
  resource,
  dateRange,
  initialState,
  seedKey,
}: UseControlledChartConfiguratorArgs): UseControlledChartConfiguratorResult {
  const draft = useControlledChartConfiguratorDraft({
    allowedMetrics,
    initialState,
    seedKey,
  });
  return useControlledChartConfiguratorFromDraft({
    draft,
    resource,
    dateRange,
  });
}
