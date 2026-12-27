import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from 'react';
import { useAnalyticsHost } from '../core/host/AnalyticsHostProvider';
import type { CoreComputedMetricSpec } from '../core/query/aceDagRunner';
import {
  AnalyticsSurfaceStateScope,
  type AnalyticsSurfaceStateScopeProps,
} from '../core/state/AnalyticsSurfaceStateScope';
import {
  filterValuesSupportedByDimensionMeta,
  type CoreSurfaceDateRangeConfig,
  type CoreSurfaceGranularityConfig,
} from '../core/state/surfaceResolvers';
import type { DimensionMetadata, MetricMetadata } from '../core/types/metadata';
import {
  AnalyticsDateRangeType,
  AnalyticsGranularity,
  type AnalyticsChartResource,
} from '../core/types/protocol';
import { getStrictestRetentionDaysFromMeta } from '../core/utils/comparisonRange';
import { DAY_MS } from '../core/utils/time';
import { useOptionalTemplateUrlState } from './AnalyticsSduiTemplateProvider';
import { isSduiRankedDimension } from './sduiDimensions';
import type {
  AnalyticsSduiCustomRendererMap,
  AnalyticsSduiExecuteOperation,
  AnalyticsSduiOperations,
  AnalyticsSduiScopeConfig,
  AnalyticsSduiText,
} from './types';
import { useSduiMetricAvailability } from './useSduiMetricAvailability';

const DEFAULT_RETENTION_DAYS = 365;
const EMPTY_METRIC_ID_LIST: readonly string[] = [];
const DEFAULT_SDUI_SUPPORTED_DATE_RANGES: readonly AnalyticsDateRangeType[] = [
  AnalyticsDateRangeType.Last1Day,
  AnalyticsDateRangeType.Last3Days,
  AnalyticsDateRangeType.Last7Days,
  AnalyticsDateRangeType.Last28Days,
  AnalyticsDateRangeType.Last56Days,
  AnalyticsDateRangeType.Last90Days,
  AnalyticsDateRangeType.Custom,
];

export type AnalyticsSduiContextValue = {
  readonly fromTemplate: boolean;
  readonly resource: AnalyticsChartResource;
  readonly metrics: Readonly<Record<string, MetricMetadata>>;
  readonly computedMetrics?: Readonly<Record<string, CoreComputedMetricSpec>>;
  readonly dimensions: Readonly<Record<string, DimensionMetadata>>;
  readonly scopedMetricIds: readonly string[];
  readonly operations?: AnalyticsSduiOperations;
  readonly executeOperation?: AnalyticsSduiExecuteOperation;
  readonly customNodeRenderers?: AnalyticsSduiCustomRendererMap;
  readonly resolveText: (text: AnalyticsSduiText | undefined) => string | undefined;
};

const AnalyticsSduiContext = createContext<AnalyticsSduiContextValue | null>(null);
AnalyticsSduiContext.displayName = 'AnalyticsSduiContext';

export const useAnalyticsSduiContext = (): AnalyticsSduiContextValue => {
  const ctx = useContext(AnalyticsSduiContext);
  if (!ctx) {
    throw new Error('useAnalyticsSduiContext must be used within <AnalyticsSDUI>.');
  }
  return ctx;
};

export type AnalyticsSduiGroupScopeProps = {
  readonly scope?: AnalyticsSduiScopeConfig;
  readonly scopedMetricIds?: readonly string[];
  readonly children: ReactNode;
};

const AvailableDateScope: FC<
  AnalyticsSurfaceStateScopeProps & { readonly metrics: readonly MetricMetadata[] }
> = ({ metrics, maxEndDateOverride, ...props }) => {
  const { resource } = useAnalyticsSduiContext();
  const { latest, isPending } = useSduiMetricAvailability(metrics, resource);
  // An empty/failed lookup keeps the configured offset (or today). Only a cold lookup blocks reads.
  const bound =
    latest && (!maxEndDateOverride || latest < maxEndDateOverride) ? latest : maxEndDateOverride;
  return (
    <AnalyticsSurfaceStateScope
      {...props}
      maxEndDateOverride={bound}
      dateRangePending={isPending}
    />
  );
};

export const AnalyticsSduiGroupScope: FC<AnalyticsSduiGroupScopeProps> = ({
  scope,
  scopedMetricIds = EMPTY_METRIC_ID_LIST,
  children,
}) => {
  const parentCtx = useAnalyticsSduiContext();
  const { fromTemplate } = parentCtx;
  const urlState = useOptionalTemplateUrlState();
  const { annotationSources } = useAnalyticsHost();
  // A template can declare controls before a host has wired the corresponding overlays.
  // Only advertise sources whose IDs the chart renderer can actually request.
  const supportedAnnotationTypes = useMemo(
    () =>
      fromTemplate
        ? scope?.supportedAnnotationTypes?.filter((type) =>
            annotationSources?.some((source) => source.id === type),
          )
        : scope?.supportedAnnotationTypes,
    [annotationSources, scope?.supportedAnnotationTypes, fromTemplate],
  );
  const defaultAnnotationTypes = useMemo(
    () =>
      fromTemplate
        ? scope?.defaultAnnotationTypes?.filter((type) => supportedAnnotationTypes?.includes(type))
        : scope?.defaultAnnotationTypes,
    [scope?.defaultAnnotationTypes, supportedAnnotationTypes, fromTemplate],
  );

  const resolvedScopedMetricMetas = useMemo(
    () =>
      scopedMetricIds
        .map((id) => parentCtx.metrics[id])
        .filter((meta): meta is MetricMetadata => meta !== undefined),
    [parentCtx.metrics, scopedMetricIds],
  );

  const explicitDateRangeConfig = scope?.dateRangeConfig;
  const explicitGranularityConfig = scope?.granularityConfig;
  const explicitSupportedBreakdowns = scope?.supportedBreakdownDimensions;
  const rawMaxEndDate = scope?.maxEndDateOverride;
  const parentDimensions = parentCtx.dimensions;

  const derivedDateRangeConfig = useMemo<CoreSurfaceDateRangeConfig>(() => {
    if (explicitDateRangeConfig) {
      return {
        ...explicitDateRangeConfig,
        minStartDate: explicitDateRangeConfig.minStartDate
          ? new Date(explicitDateRangeConfig.minStartDate)
          : undefined,
      };
    }
    const minRetentionDays =
      getStrictestRetentionDaysFromMeta(resolvedScopedMetricMetas) ?? DEFAULT_RETENTION_DAYS;
    return {
      supportedRanges: DEFAULT_SDUI_SUPPORTED_DATE_RANGES,
      defaultRange: AnalyticsDateRangeType.Last28Days,
      maxStartDateOffsetDays: minRetentionDays,
    };
  }, [explicitDateRangeConfig, resolvedScopedMetricMetas]);

  const derivedGranularityConfig = useMemo<CoreSurfaceGranularityConfig>(() => {
    if (explicitGranularityConfig) {
      return explicitGranularityConfig;
    }
    const unioned = new Set<AnalyticsGranularity>();
    for (const meta of resolvedScopedMetricMetas) {
      for (const gran of meta.selectableGranularities) {
        unioned.add(gran);
      }
    }
    return {
      options: unioned.size > 0 ? Array.from(unioned) : [AnalyticsGranularity.OneDay],
    };
  }, [explicitGranularityConfig, resolvedScopedMetricMetas]);

  const derivedSupportedBreakdowns = useMemo(() => {
    if (explicitSupportedBreakdowns) {
      return explicitSupportedBreakdowns;
    }
    const unioned = new Set<string>();
    for (const meta of resolvedScopedMetricMetas) {
      for (const dimId of meta.supportedDimensions) {
        if (parentDimensions[dimId]) {
          unioned.add(dimId);
        }
      }
    }
    return Array.from(unioned);
  }, [explicitSupportedBreakdowns, parentDimensions, resolvedScopedMetricMetas]);

  const filterAllowlist = scope?.supportedFilterDimensions;
  const supportedFilterDimensions = useMemo(
    () =>
      Object.values(parentDimensions)
        .filter((dim) => dim.isFilterable && (!filterAllowlist || filterAllowlist.includes(dim.id)))
        .map((dim) => dim.id),
    [parentDimensions, filterAllowlist],
  );
  const binding = useMemo(() => {
    if (!fromTemplate || !scope?.syncToUrl || !urlState) {
      return undefined;
    }
    const { value, onChange } = urlState;
    // A URL may have been shared from another page. Only consume controls and
    // selectable dimensions declared by this group, never a ranked pseudo-dimension.
    const selectable = (id: string) =>
      Object.hasOwn(parentDimensions, id) && !isSduiRankedDimension(parentDimensions[id]);
    const dimensions = supportedFilterDimensions.filter(selectable);
    const filters = value.filters?.flatMap(({ dimension, values }) => {
      if (!dimensions.includes(dimension)) {
        return [];
      }
      const valid = filterValuesSupportedByDimensionMeta(parentDimensions[dimension], values);
      return valid.length ? [{ dimension, values: valid }] : [];
    });
    return {
      value: {
        ...value,
        granularity:
          explicitGranularityConfig || scope.inferredSelectors?.includes('granularity')
            ? value.granularity
            : undefined,
        breakdown:
          explicitSupportedBreakdowns || scope.inferredSelectors?.includes('breakdown')
            ? value.breakdown?.filter(selectable)
            : undefined,
        filters: filters?.length ? filters : undefined,
        annotations: supportedAnnotationTypes ? value.annotations : undefined,
      },
      onChange,
    };
  }, [
    fromTemplate,
    scope,
    urlState,
    parentDimensions,
    supportedFilterDimensions,
    explicitGranularityConfig,
    explicitSupportedBreakdowns,
    supportedAnnotationTypes,
  ]);
  const [mountedAt] = useState(Date.now);
  const offset = scope?.maxEndDateOffset ?? 0;
  const maxEndDateOverride = useMemo(
    () =>
      rawMaxEndDate
        ? new Date(rawMaxEndDate)
        : offset
          ? new Date(mountedAt - offset * DAY_MS)
          : undefined,
    [mountedAt, offset, rawMaxEndDate],
  );
  const nextCtx = useMemo<AnalyticsSduiContextValue>(
    () => ({
      ...parentCtx,
      scopedMetricIds,
    }),
    [parentCtx, scopedMetricIds],
  );

  const defaultSelection = scope?.defaultDateRangeSelection;
  const defaultDateRangeSelection = useMemo(
    () =>
      defaultSelection?.type === 'Custom'
        ? {
            ...defaultSelection,
            startTime: new Date(defaultSelection.startTime),
            endTime: new Date(defaultSelection.endTime),
          }
        : defaultSelection,
    [defaultSelection],
  );
  const comparison = scope?.defaultComparison;
  const defaultComparison = useMemo(
    () =>
      !comparison
        ? undefined
        : comparison.customStartDate !== undefined
          ? { enabled: comparison.enabled, customStartDate: new Date(comparison.customStartDate) }
          : { enabled: comparison.enabled, relativeOffset: comparison.relativeOffset },
    [comparison],
  );
  const stateProps: AnalyticsSurfaceStateScopeProps = {
    binding,
    dateRangeConfig: derivedDateRangeConfig,
    defaultDateRangeSelection,
    maxEndDateOverride,
    granularityConfig: derivedGranularityConfig,
    defaultGranularity: scope?.defaultGranularity,
    supportedBreakdownDimensions: derivedSupportedBreakdowns,
    defaultBreakdown: scope?.defaultBreakdown,
    defaultFilters: scope?.defaultFilters,
    supportedFilterDimensions,
    supportedAnnotationTypes,
    defaultAnnotationTypes,
    defaultComparison,
    children,
  };
  return (
    <AnalyticsSduiContext.Provider value={nextCtx}>
      {scope?.endDateBehavior === 'LatestAvailableForMetrics' && !rawMaxEndDate ? (
        <AvailableDateScope {...stateProps} metrics={resolvedScopedMetricMetas} />
      ) : (
        <AnalyticsSurfaceStateScope {...stateProps} />
      )}
    </AnalyticsSduiContext.Provider>
  );
};

export const AnalyticsSduiRootContextProvider: FC<{
  readonly fromTemplate: boolean;
  readonly resource: AnalyticsChartResource;
  readonly metrics: Readonly<Record<string, MetricMetadata>>;
  readonly computedMetrics?: Readonly<Record<string, CoreComputedMetricSpec>>;
  readonly dimensions: Readonly<Record<string, DimensionMetadata>>;
  readonly scopedMetricIds: readonly string[];
  readonly operations?: AnalyticsSduiOperations;
  readonly executeOperation?: AnalyticsSduiExecuteOperation;
  readonly customNodeRenderers?: AnalyticsSduiCustomRendererMap;
  readonly children: ReactNode;
}> = ({
  fromTemplate,
  resource,
  metrics,
  computedMetrics,
  dimensions,
  scopedMetricIds,
  operations,
  executeOperation,
  customNodeRenderers,
  children,
}) => {
  const host = useAnalyticsHost();

  const resolveText = useCallback(
    (text: AnalyticsSduiText | undefined): string | undefined => {
      if (text === undefined) {
        return undefined;
      }
      if (typeof text === 'string') {
        return text;
      }
      const translated = host.translate({ key: text.key, namespace: text.namespace }, text.params);
      if (translated && translated !== text.key) {
        return translated;
      }
      return (
        text.fallback?.replaceAll(
          /\{([^{}]+)\}/g,
          (match: string, key: string) => text.params?.[key] ?? match,
        ) ?? translated
      );
    },
    [host],
  );

  const value = useMemo<AnalyticsSduiContextValue>(
    () => ({
      fromTemplate,
      resource,
      metrics,
      computedMetrics,
      dimensions,
      scopedMetricIds,
      operations,
      executeOperation,
      customNodeRenderers,
      resolveText,
    }),
    [
      computedMetrics,
      customNodeRenderers,
      dimensions,
      executeOperation,
      fromTemplate,
      metrics,
      operations,
      resolveText,
      resource,
      scopedMetricIds,
    ],
  );

  return <AnalyticsSduiContext.Provider value={value}>{children}</AnalyticsSduiContext.Provider>;
};
