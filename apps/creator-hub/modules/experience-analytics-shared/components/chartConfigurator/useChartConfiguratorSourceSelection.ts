'use memo';

import { useCallback, useMemo, useState } from 'react';
import { RAQIV2Dimension, RAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import type {
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TChartConfiguratorMetrics } from '../../chartConfigurator/chartConfiguratorMetricsConfig';
import { codegenChartConfiguratorMetricToGroup } from '../../chartConfigurator/codegenChartConfiguratorMetricGrouping';
import {
  getFilterValueForDimension,
  type UIFilters,
} from '../../layout/ExperienceAnalyticsPageControlBar/filterUtils';

export const customEventsMetric: TChartConfiguratorMetrics = RAQIV2UIMetric.CustomEventsV2;

export const customEventsSourceKey: TranslationKey = {
  key: 'Heading.CustomEvents',
  namespace: TranslationNamespace.Analytics,
};

const economySourceKey: TranslationKey = {
  key: 'Heading.Economy',
  namespace: TranslationNamespace.Analytics,
};

export function isCustomEventsSource(sourceFilter: TranslationKey | null): boolean {
  return (
    sourceFilter?.key === customEventsSourceKey.key &&
    sourceFilter.namespace === customEventsSourceKey.namespace
  );
}

export function isEconomySource(sourceFilter: TranslationKey | null): boolean {
  return (
    sourceFilter?.key === economySourceKey.key &&
    sourceFilter.namespace === economySourceKey.namespace
  );
}

export function initSourceFromMetric(
  metric: TChartConfiguratorMetrics | null,
): TranslationKey | null {
  if (metric === customEventsMetric) {
    return customEventsSourceKey;
  }
  return null;
}

function initSourceFromMetricAndFilters(
  metric: TChartConfiguratorMetrics | null,
  filters: UIFilters,
): TranslationKey | null {
  return (
    initSourceFromMetric(metric) ??
    (getFilterValueForDimension(filters, RAQIV2Dimension.CustomEventName, null)
      ? customEventsSourceKey
      : null)
  );
}

export type SourceChangeResult =
  | { kind: 'keep' }
  | { kind: 'setMetric'; metric: TChartConfiguratorMetrics }
  | { kind: 'clearMetric' }
  | { kind: 'clearMetricAndFilters' };

/**
 * Computes the side-effects of a source change without mutating any state.
 */
export function computeSourceChange(
  newSource: TranslationKey | null,
  currentMetric: TChartConfiguratorMetrics | null,
  translate: TranslationKeyToFormattedText,
): SourceChangeResult {
  if (isCustomEventsSource(newSource)) {
    return { kind: 'setMetric', metric: customEventsMetric };
  }

  if (currentMetric === customEventsMetric) {
    return { kind: 'clearMetricAndFilters' };
  }

  if (newSource && currentMetric) {
    const newSourceLabel = translate(newSource);
    const currentGroupLabel = translate(codegenChartConfiguratorMetricToGroup(currentMetric));
    if (currentGroupLabel !== newSourceLabel) {
      return { kind: 'clearMetric' };
    }
  }

  return { kind: 'keep' };
}

export function filterMetricsForSource(
  availableMetrics: readonly TChartConfiguratorMetrics[],
  sourceFilter: TranslationKey | null,
  translate: TranslationKeyToFormattedText,
): TChartConfiguratorMetrics[] {
  const nonCustom = availableMetrics.filter((m) => m !== customEventsMetric);
  if (!sourceFilter || isCustomEventsSource(sourceFilter)) {
    return nonCustom;
  }
  const sourceLabel = translate(sourceFilter);
  return nonCustom.filter((m) => {
    const groupLabel = translate(codegenChartConfiguratorMetricToGroup(m));
    return groupLabel === sourceLabel;
  });
}

/**
 * Determines whether the chart query should proceed given the current
 * custom-events mode, the async context metric, and the active filters.
 *
 * Returns `false` to block the chart when:
 * - The local source mode and async context metric disagree (transition in progress)
 * - Custom events mode is active but no CustomEventName filter has been selected
 * - Custom events mode is inactive but a stale CustomEventName filter remains
 */
export function isCustomEventsQueryReady(
  isCustomEventsMode: boolean,
  metric: TChartConfiguratorMetrics | null,
  filters: UIFilters | undefined,
): boolean {
  const metricIsCustom = metric === customEventsMetric;
  const hasCustomEventNameFilter =
    getFilterValueForDimension(filters ?? [], RAQIV2Dimension.CustomEventName, null) !== null;
  if (isCustomEventsMode !== metricIsCustom) {
    return false;
  }
  if (isCustomEventsMode) {
    return hasCustomEventNameFilter;
  }
  return !hasCustomEventNameFilter;
}

export type UseChartConfiguratorSourceSelectionArgs = {
  metric: TChartConfiguratorMetrics | null;
  setMetric: (metric: TChartConfiguratorMetrics | null) => void;
  availableMetrics: readonly TChartConfiguratorMetrics[];
  translate: TranslationKeyToFormattedText;
  filters: UIFilters;
};

export type UseChartConfiguratorSourceSelectionResult = {
  sourceFilter: TranslationKey | null;
  isCustomEventsMode: boolean;
  filteredMetrics: TChartConfiguratorMetrics[];
  handleSourceChange: (source: TranslationKey | null) => void;
};

type SourceSelectionState =
  | { kind: 'idle'; selectedSource: TranslationKey | null }
  | {
      kind: 'awaitingMetric';
      selectedSource: TranslationKey | null;
      metric: TChartConfiguratorMetrics;
    }
  | { kind: 'awaitingMetricClear'; selectedSource: TranslationKey | null }
  | { kind: 'awaitingMetricAndFilterClear'; selectedSource: TranslationKey | null };

const getSynchronizedSource = (
  metric: TChartConfiguratorMetrics | null,
  hasCustomEventNameFilter: boolean,
  selectedSource: TranslationKey | null,
): TranslationKey | null => {
  if (metric === customEventsMetric || hasCustomEventNameFilter) {
    return customEventsSourceKey;
  }
  return isCustomEventsSource(selectedSource) ? null : selectedSource;
};

const hasPendingSourceCaughtUp = (
  selection: SourceSelectionState,
  metric: TChartConfiguratorMetrics | null,
  hasCustomEventNameFilter: boolean,
): boolean => {
  switch (selection.kind) {
    case 'idle':
      return false;
    case 'awaitingMetric':
      return metric === selection.metric;
    case 'awaitingMetricClear':
      return metric === null;
    case 'awaitingMetricAndFilterClear':
      return metric !== customEventsMetric && !hasCustomEventNameFilter;
    default: {
      const exhaustiveCheck: never = selection;
      return exhaustiveCheck;
    }
  }
};

const toIdleSelection = (selectedSource: TranslationKey | null): SourceSelectionState => ({
  kind: 'idle',
  selectedSource,
});

/**
 * Manages the source selector and its relationship with custom events mode.
 *
 * `sourceFilter` is derived during render:
 * - While a source change is awaiting metric or filter catch-up, use the user's
 *   `selectedSource` so an async metric or URL-filter prop cannot snap the UI
 *   back mid-transition.
 * - Otherwise follow `metric` / CustomEventName (URL restore, external filters).
 *
 * `isCustomEventsMode` is derived from that `sourceFilter`.
 *
 * `setMetric` owns the complete metric transition, including clearing
 * source-specific filters when leaving Custom Events. URL-backed owners must
 * commit those values in one router update. The pending selection only keeps
 * the selector responsive while controlled props catch up; it does not issue
 * a second external write.
 */
export function useChartConfiguratorSourceSelection({
  metric,
  setMetric,
  availableMetrics,
  translate,
  filters,
}: UseChartConfiguratorSourceSelectionArgs): UseChartConfiguratorSourceSelectionResult {
  const [sourceSelection, setSourceSelection] = useState<SourceSelectionState>(() =>
    toIdleSelection(initSourceFromMetricAndFilters(metric, filters)),
  );

  const hasCustomEventNameFilter = Boolean(
    getFilterValueForDimension(filters, RAQIV2Dimension.CustomEventName, null),
  );
  const synchronizedSource = getSynchronizedSource(
    metric,
    hasCustomEventNameFilter,
    sourceSelection.selectedSource,
  );
  const sourceFilter =
    sourceSelection.kind === 'idle' ? synchronizedSource : sourceSelection.selectedSource;
  const isCustomEventsMode = isCustomEventsSource(sourceFilter);

  if (hasPendingSourceCaughtUp(sourceSelection, metric, hasCustomEventNameFilter)) {
    setSourceSelection((currentSelection) =>
      currentSelection.kind === 'idle'
        ? currentSelection
        : toIdleSelection(currentSelection.selectedSource),
    );
  } else if (
    sourceSelection.kind === 'idle' &&
    synchronizedSource !== sourceSelection.selectedSource
  ) {
    setSourceSelection((currentSelection) => {
      if (
        currentSelection.kind !== 'idle' ||
        currentSelection.selectedSource === synchronizedSource
      ) {
        return currentSelection;
      }
      return toIdleSelection(synchronizedSource);
    });
  }

  const filteredMetrics = useMemo(
    () => filterMetricsForSource(availableMetrics, sourceFilter, translate),
    [availableMetrics, sourceFilter, translate],
  );

  const handleSourceChange = useCallback(
    (newSource: TranslationKey | null) => {
      const result = computeSourceChange(newSource, metric, translate);
      switch (result.kind) {
        case 'keep':
          setSourceSelection((currentSelection) => ({
            ...currentSelection,
            selectedSource: newSource,
          }));
          return;
        case 'setMetric':
          setSourceSelection({
            kind: 'awaitingMetric',
            selectedSource: newSource,
            metric: result.metric,
          });
          setMetric(result.metric);
          return;
        case 'clearMetric':
          setSourceSelection({
            kind: 'awaitingMetricClear',
            selectedSource: newSource,
          });
          setMetric(null);
          return;
        case 'clearMetricAndFilters':
          setSourceSelection({
            kind: 'awaitingMetricAndFilterClear',
            selectedSource: newSource,
          });
          setMetric(null);
          return;
        default: {
          const exhaustiveCheck: never = result;
          throw new Error(`Unhandled source change ${String(exhaustiveCheck)}`);
        }
      }
    },
    [metric, setMetric, translate],
  );

  return { sourceFilter, isCustomEventsMode, filteredMetrics, handleSourceChange };
}
