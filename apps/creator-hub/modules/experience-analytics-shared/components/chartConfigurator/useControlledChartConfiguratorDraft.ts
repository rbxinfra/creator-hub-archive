import { useCallback, useMemo, useReducer, type Dispatch } from 'react';
import type { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { TChartConfiguratorMetrics } from '../../chartConfigurator/chartConfiguratorMetricsConfig';
import {
  ControlledChartConfiguratorActionType,
  controlledChartConfiguratorReducer,
  createInitialControlledChartConfiguratorState,
  deriveControlledChartConfiguratorMetrics,
  type ControlledChartConfiguratorAction,
  type ControlledChartConfiguratorInitialState,
  type ControlledChartConfiguratorState,
} from '../../chartConfigurator/controlledChartConfiguratorState';
import { DefaultExploreModeDateRanges } from '../../chartConfigurator/defaultExploreModeDateRanges';
import {
  getIntersectedExploreModeDateRangesForMetrics,
  isComputedMetricAllowedForChartConfigurator,
} from '../../chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import useStableArray from '../../hooks/useStableArray';
import type { ComputedMetric, MetricLike } from '../../types/ComputedMetric';
import type { AnalyticsTableMetricColumn } from '../RAQIV2/table/AnalyticsTableMetricColumn';

const getCompletedTableMetricLikes = (
  columns: readonly AnalyticsTableMetricColumn[],
): MetricLike[] => columns.flatMap((column) => (column.metric ? [column.metric] : []));

export type UseControlledChartConfiguratorDraftArgs = {
  readonly allowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly initialState?: ControlledChartConfiguratorInitialState;
  readonly seedKey?: string;
};

/**
 * Reducer + metric-intersection draft for controlled configurator surfaces.
 *
 * Kept separate from provider-bound chart-spec derivation so hosts can put
 * `dateRangeOptions` onto page-config `supportedRanges` before the date-range
 * provider mounts. That lets leftover presets (e.g. Last 1 hour after switching
 * to a daily metric) fall back on the same render, with no post-paint snap.
 */
export type ControlledChartConfiguratorDraft = {
  readonly seedKey: string;
  readonly initialState: ControlledChartConfiguratorInitialState | undefined;
  readonly stableAllowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly state: ControlledChartConfiguratorState;
  readonly dispatch: Dispatch<ControlledChartConfiguratorAction>;
  readonly metric: TChartConfiguratorMetrics | null;
  readonly computedMetric: ComputedMetric | null;
  readonly executionMetric: MetricLike | null;
  readonly displaySourceMetrics: readonly TChartConfiguratorMetrics[];
  readonly displayMetric: TChartConfiguratorMetrics | null;
  readonly dateRangeOptions: readonly RAQIV2DateRangeType[];
  readonly hasUnsupportedSourceMetrics: boolean;
  readonly hasSharedDateRanges: boolean;
  readonly setMetric: (nextMetric: TChartConfiguratorMetrics | null) => void;
  readonly setComputedMetric: (nextComputedMetric: ComputedMetric | null) => void;
};

export default function useControlledChartConfiguratorDraft({
  allowedMetrics,
  initialState,
  seedKey = 'default',
}: UseControlledChartConfiguratorDraftArgs): ControlledChartConfiguratorDraft {
  const stableAllowedMetrics = useStableArray(allowedMetrics);
  const reseedKey = useMemo(
    () => JSON.stringify({ seedKey, allowedMetrics: [...stableAllowedMetrics] }),
    [seedKey, stableAllowedMetrics],
  );
  const stateSeed = useMemo(
    () => ({ allowedMetrics: stableAllowedMetrics, initialState, reseedKey }),
    [stableAllowedMetrics, initialState, reseedKey],
  );
  const [state, dispatch] = useReducer(
    controlledChartConfiguratorReducer,
    stateSeed,
    createInitialControlledChartConfiguratorState,
  );

  // Reset before committing children when the semantic seed changes. This
  // prevents a stale frame while preserving local edits across equivalent
  // allowlist/initial-state object identities.
  if (state.reseedKey !== reseedKey) {
    dispatch({
      type: ControlledChartConfiguratorActionType.ResetFromSeed,
      seed: stateSeed,
    });
  }

  const { metric, computedMetric, tableColumns } = state;

  const setMetric = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null) => {
      dispatch({
        type: ControlledChartConfiguratorActionType.SetMetric,
        metric: nextMetric && stableAllowedMetrics.includes(nextMetric) ? nextMetric : null,
      });
    },
    [dispatch, stableAllowedMetrics],
  );

  const setComputedMetric = useCallback(
    (nextComputedMetric: ComputedMetric | null) => {
      if (nextComputedMetric === null) {
        dispatch({
          type: ControlledChartConfiguratorActionType.SetComputedMetric,
          computedMetric: null,
        });
        return;
      }
      const isAllowed = isComputedMetricAllowedForChartConfigurator({
        computedMetric: nextComputedMetric,
        allowedMetrics: stableAllowedMetrics,
      });
      dispatch({
        type: ControlledChartConfiguratorActionType.SetComputedMetric,
        computedMetric: isAllowed ? nextComputedMetric : null,
      });
    },
    [dispatch, stableAllowedMetrics],
  );

  const executionMetric = useMemo<MetricLike | null>(() => {
    if (computedMetric) {
      return computedMetric;
    }
    return metric;
  }, [computedMetric, metric]);

  const metricDerivation = useMemo(
    () =>
      deriveControlledChartConfiguratorMetrics({
        executionMetric,
        fallbackMetric: metric,
        allowedMetrics: stableAllowedMetrics,
      }),
    [executionMetric, metric, stableAllowedMetrics],
  );
  const tableMetricDerivations = useMemo(
    () =>
      getCompletedTableMetricLikes(tableColumns).map((tableMetric) =>
        deriveControlledChartConfiguratorMetrics({
          executionMetric: tableMetric,
          fallbackMetric: null,
          allowedMetrics: stableAllowedMetrics,
        }),
      ),
    [stableAllowedMetrics, tableColumns],
  );
  const isTableMode = state.chartTypeOverride === ChartType.Table;
  const tableSourceMetrics = useStableArray(
    tableMetricDerivations.flatMap((derivation) => derivation.displaySourceMetrics),
  );
  const tableDateRangeOptions = useMemo(() => {
    if (tableSourceMetrics.length === 0) {
      return [...DefaultExploreModeDateRanges];
    }
    return getIntersectedExploreModeDateRangesForMetrics(tableSourceMetrics);
  }, [tableSourceMetrics]);
  const displaySourceMetrics = useStableArray(
    isTableMode ? tableSourceMetrics : metricDerivation.displaySourceMetrics,
  );

  const displayMetric = useMemo((): TChartConfiguratorMetrics | null => {
    if (!displaySourceMetrics.length) {
      return null;
    }
    if (metric && displaySourceMetrics.some((sourceMetric) => sourceMetric === metric)) {
      return metric;
    }
    return displaySourceMetrics[0];
  }, [displaySourceMetrics, metric]);

  return {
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
    dateRangeOptions: isTableMode ? tableDateRangeOptions : metricDerivation.dateRangeOptions,
    hasUnsupportedSourceMetrics: isTableMode
      ? tableMetricDerivations.some((derivation) => derivation.hasUnsupportedSourceMetrics)
      : metricDerivation.hasUnsupportedSourceMetrics,
    hasSharedDateRanges: isTableMode
      ? tableSourceMetrics.length === 0 || tableDateRangeOptions.length > 0
      : metricDerivation.hasSharedDateRanges,
    setMetric,
    setComputedMetric,
  };
}
