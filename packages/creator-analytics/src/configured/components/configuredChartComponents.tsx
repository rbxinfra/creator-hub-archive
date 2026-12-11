import React, { type FC, type ReactNode, useMemo } from 'react';
import type { SelectionCallback, SingleChartCardContainerProps } from '@rbx/analytics-ui';
import type { TRAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import {
  AnalyticsChart,
  CoreAnalyticsChartType,
  type CoreAdditionalMetricSpec,
  type CoreChartDataBundle,
} from '../../core/charts/AnalyticsChart';
import {
  AnalyticsChartPlaceholder,
  CoreChartPlaceholderState,
  type CoreChartPlaceholderState as TCoreChartPlaceholderState,
} from '../../core/charts/AnalyticsChartPlaceholder';
import {
  AnalyticsSankeyChart,
  type AnalyticsSankeyChartProps,
} from '../../core/charts/AnalyticsSankeyChart';
import {
  getCoreTabSummarySpec,
  type CoreTabSummarySelectionSpec,
} from '../../core/charts/AnalyticsTabbedChart';
import {
  AnalyticsTreemapChart,
  type AnalyticsTreemapChartProps,
} from '../../core/charts/AnalyticsTreemapChart';
import { useAnalyticsHost, useOptionalAnalyticsHost } from '../../core/host/AnalyticsHostProvider';
import { toCoreQuotaOverlay, type CoreQuotaOverlaySpec } from '../../core/overlays/chartOverlays';
import { isCoreComputedMetricSpec } from '../../core/query/aceDagRunner';
import type { DimensionMetadata } from '../../core/types/metadata';
import { supportsCoreMetricDimension } from '../../core/utils/metricVariant';
import { isConfiguredSupportedBreakdownDimension } from '../controls/configuredControls';
import {
  ConfiguredExploreChartType,
  getConfiguredPreferredChartType,
} from '../display/configuredMetricDisplayConfig';
import { resolveDimensionMetadata } from '../resolvers/resolveDimensionMetadata';
import {
  getConfiguredQuotaConfigForMetric,
  isConfiguredRAQIV2Metric,
  resolveConfiguredNumericMetricMetadata,
  isConfiguredNumericUIMetric,
  resolveMetricMetadata,
} from '../resolvers/resolveMetricMetadata';
import {
  computeConfiguredSpecOverride,
  type ConfiguredChartChromeRenderParams,
  type ConfiguredChartConfig,
  type ConfiguredChartConfigMetricEntry,
  type ConfiguredChartContext,
  type ConfiguredChartMetricLike,
} from '../types/configuredComponentTypes';

const resolveDimensionMapForMetric = (
  supportedDimensions: readonly string[],
  extraDimensions: readonly string[] = [],
): Readonly<Record<string, DimensionMetadata>> => {
  const map: Record<string, DimensionMetadata> = {};
  for (const dim of [...supportedDimensions, ...extraDimensions]) {
    if (!isConfiguredSupportedBreakdownDimension(dim)) {
      continue;
    }
    const resolved = resolveDimensionMetadata(dim);
    if (resolved) {
      map[dim] = resolved;
    }
  }
  return map;
};

const exploreChartTypeToCoreChartType = (
  chartType: Exclude<ConfiguredExploreChartType, typeof ConfiguredExploreChartType.Table>,
): CoreAnalyticsChartType => {
  switch (chartType) {
    case ConfiguredExploreChartType.Spline:
      return CoreAnalyticsChartType.Spline;
    case ConfiguredExploreChartType.Area:
      return CoreAnalyticsChartType.Area;
    case ConfiguredExploreChartType.Column:
      return CoreAnalyticsChartType.StackedColumn;
    case ConfiguredExploreChartType.Bar:
      return CoreAnalyticsChartType.HorizontalBar;
    case ConfiguredExploreChartType.Map:
      return CoreAnalyticsChartType.MapAndBar;
    case ConfiguredExploreChartType.Pie:
      return CoreAnalyticsChartType.Pie;
    case ConfiguredExploreChartType.DurationSpline:
      return CoreAnalyticsChartType.DurationSpline;
    case ConfiguredExploreChartType.DurationArea:
      return CoreAnalyticsChartType.DurationArea;
    case ConfiguredExploreChartType.MultipleMetricSpline:
      return CoreAnalyticsChartType.MultiMetricSpline;
    default: {
      const exhaustiveCheck: never = chartType;
      throw new Error(`Unsupported configured chart type: ${String(exhaustiveCheck)}`);
    }
  }
};

const resolveMetricLikeMeta = (metric: ConfiguredChartMetricLike) => {
  if (!isCoreComputedMetricSpec(metric)) {
    return resolveConfiguredNumericMetricMetadata(metric);
  }
  if (metric.metricMeta.valueType !== 'Numeric') {
    throw new Error(`Metric ${metric.id} is not a numeric metric`);
  }
  return metric.metricMeta;
};

export { CoreChartPlaceholderState as AnalyticsConfigChartPlaceholderState };

export type AnalyticsConfigChartPlaceholderProps = {
  readonly chartConfig: Pick<
    ConfiguredChartConfig,
    | 'titleLabel'
    | 'titleKey'
    | 'titleKeyByGranularity'
    | 'tooltipLabel'
    | 'definitionTooltipKey'
    | 'definitionTooltipKeyByGranularity'
    | 'chartHeight'
    | 'chartStyleMode'
  > & { readonly metric?: ConfiguredChartMetricLike };
  readonly chartContext: Pick<ConfiguredChartContext, 'granularity'>;
  readonly state: TCoreChartPlaceholderState;
  readonly noDataDescription?: string;
};

export const AnalyticsConfigChartPlaceholder: FC<AnalyticsConfigChartPlaceholderProps> = ({
  chartConfig,
  chartContext,
  state,
  noDataDescription,
}) => {
  const host = useOptionalAnalyticsHost();
  const effectiveTitleKey =
    chartConfig.titleKeyByGranularity?.[chartContext.granularity] ?? chartConfig.titleKey;
  const effectiveTooltipKey =
    chartConfig.definitionTooltipKeyByGranularity?.[chartContext.granularity] ??
    chartConfig.definitionTooltipKey;
  const primaryMetric = chartConfig.metric;
  const metricMeta = useMemo(
    () => (primaryMetric ? resolveMetricLikeMeta(primaryMetric) : undefined),
    [primaryMetric],
  );

  const titleDescriptor = effectiveTitleKey ?? metricMeta?.localizedName;
  const titleLabel =
    chartConfig.titleLabel ??
    (titleDescriptor ? host?.translate(titleDescriptor) : undefined) ??
    '';
  const titleTooltipLabel =
    chartConfig.tooltipLabel ??
    (effectiveTooltipKey ? host?.translate(effectiveTooltipKey) : undefined);

  return (
    <AnalyticsChartPlaceholder
      titleLabel={titleLabel}
      titleTooltipLabel={titleTooltipLabel}
      state={state}
      noDataDescription={noDataDescription}
      chartHeight={chartConfig.chartHeight}
      chartStyleMode={chartConfig.chartStyleMode}
    />
  );
};

export const getConfiguredQuotaOverlay = (
  metric: TRAQIV2Metric,
): CoreQuotaOverlaySpec | undefined =>
  toCoreQuotaOverlay(getConfiguredQuotaConfigForMetric(metric, (label) => label));

export type AnalyticsConfigChartProps = {
  readonly chartConfig: ConfiguredChartConfig;
  readonly chartContext: ConfiguredChartContext;
  readonly onSelectChartRegion?: SelectionCallback<number> | null;
  readonly chartControl?: ReactNode;
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly footerContent?: ReactNode;
  readonly renderCardChrome?: (params: ConfiguredChartChromeRenderParams) => ReactNode;
  readonly onBundleUpdated?: (bundle: CoreChartDataBundle) => void;
};

export const AnalyticsConfigChart: FC<AnalyticsConfigChartProps> = ({
  chartConfig,
  chartContext,
  onSelectChartRegion,
  chartControl,
  headerActionItems,
  footerContent,
  renderCardChrome,
  onBundleUpdated,
}) => {
  const host = useAnalyticsHost();

  const entries = useMemo<readonly ConfiguredChartConfigMetricEntry[]>(() => {
    if (chartConfig.metricsConfig) {
      return chartConfig.metricsConfig;
    }
    return [{ metric: chartConfig.metric, overrides: chartConfig.overrides }];
  }, [chartConfig.metric, chartConfig.metricsConfig, chartConfig.overrides]);

  const primaryEntry = entries[0];
  const secondaryEntry = entries[1];
  if (entries.length < 1 || entries.length > 2 || !primaryEntry.metric) {
    throw new Error(
      'Configured charts require one primary metric and at most one secondary metric.',
    );
  }

  const primaryMeta = useMemo(
    () => (primaryEntry ? resolveMetricLikeMeta(primaryEntry.metric) : undefined),
    [primaryEntry],
  );
  const secondaryMeta = useMemo(
    () => (secondaryEntry ? resolveMetricLikeMeta(secondaryEntry.metric) : undefined),
    [secondaryEntry],
  );

  const resolvedChartType = useMemo(() => {
    if (chartConfig.chartType) {
      return exploreChartTypeToCoreChartType(chartConfig.chartType);
    }
    if (entries.length > 1) {
      return CoreAnalyticsChartType.MultiMetricSpline;
    }
    if (
      chartConfig.constantBand ||
      chartConfig.quotaOverlay ||
      chartConfig.enableConfiguredQuota ||
      chartConfig.benchmarkOverlay ||
      chartConfig.annotations ||
      chartConfig.enabledAnnotationIds
    ) {
      return CoreAnalyticsChartType.Spline;
    }
    const atomicMetric =
      primaryEntry && !isCoreComputedMetricSpec(primaryEntry.metric) ? primaryEntry.metric : null;
    const preferred = atomicMetric ? getConfiguredPreferredChartType(atomicMetric) : null;
    if (!preferred || preferred === ConfiguredExploreChartType.Table) {
      return CoreAnalyticsChartType.Spline;
    }
    return exploreChartTypeToCoreChartType(preferred);
  }, [chartConfig, entries.length, primaryEntry]);

  const overriddenPrimary = useMemo(
    () =>
      computeConfiguredSpecOverride(chartContext, primaryEntry?.overrides ?? chartConfig.overrides),
    [chartConfig.overrides, chartContext, primaryEntry?.overrides],
  );
  const primaryCoreFilter = useMemo(
    () =>
      overriddenPrimary.filter?.map((f) => ({
        dimension: f.dimension,
        values: [...f.values],
        operation: f.operation,
      })),
    [overriddenPrimary.filter],
  );

  const secondarySpec = useMemo<CoreAdditionalMetricSpec | undefined>(() => {
    if (!secondaryEntry || !secondaryMeta) {
      return undefined;
    }
    // Only shared filters supported by this metric are inherited. Explicit
    // secondary overrides apply to this context, never to the primary's resolved one.
    const overriddenSec = computeConfiguredSpecOverride(
      {
        ...chartContext,
        filter: chartContext.filter?.filter((f) =>
          supportsCoreMetricDimension(secondaryMeta, f.dimension),
        ),
      },
      secondaryEntry.overrides,
    );
    return {
      metricMeta: secondaryMeta,
      computedMetric: isCoreComputedMetricSpec(secondaryEntry.metric)
        ? secondaryEntry.metric
        : undefined,
      timeSpec: overriddenSec.timeSpec,
      granularity: overriddenSec.granularity,
      breakdown: overriddenSec.breakdown,
      limit: overriddenSec.limit,
      filter: (overriddenSec.filter ?? []).map((f) => ({
        dimension: f.dimension,
        values: [...f.values],
        operation: f.operation,
      })),
      useSecondaryYAxis: secondaryEntry.useSecondaryYAxis ?? true,
    };
  }, [chartContext, secondaryEntry, secondaryMeta]);

  const dimensionMetaById = useMemo(
    () =>
      resolveDimensionMapForMetric(
        [
          ...(primaryMeta?.supportedDimensions ?? []),
          ...(secondaryMeta?.supportedDimensions ?? []),
        ],
        [
          ...(overriddenPrimary.breakdown ?? []),
          ...(secondarySpec?.breakdown ?? []),
          ...(overriddenPrimary.filter?.map((f) => f.dimension) ?? []),
          ...(secondarySpec?.filter?.map((f) => f.dimension) ?? []),
        ],
      ),
    [
      overriddenPrimary.breakdown,
      overriddenPrimary.filter,
      primaryMeta?.supportedDimensions,
      secondaryMeta?.supportedDimensions,
      secondarySpec?.breakdown,
      secondarySpec?.filter,
    ],
  );

  const resolvedQuotaOverlay = useMemo<CoreQuotaOverlaySpec | undefined>(() => {
    if (chartConfig.quotaOverlay) {
      return chartConfig.quotaOverlay;
    }
    if (
      !chartConfig.enableConfiguredQuota ||
      !primaryEntry ||
      isCoreComputedMetricSpec(primaryEntry.metric) ||
      !isConfiguredRAQIV2Metric(primaryEntry.metric)
    ) {
      return undefined;
    }
    return getConfiguredQuotaOverlay(primaryEntry.metric);
  }, [chartConfig.enableConfiguredQuota, chartConfig.quotaOverlay, primaryEntry]);

  const metricMetaById = useMemo(() => {
    if (
      resolvedQuotaOverlay?.type !== 'Metric' ||
      !isConfiguredNumericUIMetric(resolvedQuotaOverlay.metricId)
    ) {
      return undefined;
    }
    const meta = resolveMetricMetadata(resolvedQuotaOverlay.metricId);
    return meta ? { [meta.id]: meta } : undefined;
  }, [resolvedQuotaOverlay]);

  const rawBounds = overriddenPrimary.timeAxisBounds;
  const xAxisBounds = useMemo<[number, number] | undefined>(
    () =>
      rawBounds && rawBounds !== 'disabled'
        ? [rawBounds[0].getTime(), rawBounds[1].getTime()]
        : undefined,
    [rawBounds],
  );

  // Ranking/Other companion requests belong to the host's ranked-query planner.
  // Don't serialize a UI-only dimension even if an untyped caller supplies one.
  for (const dimension of [
    ...(overriddenPrimary.breakdown ?? []),
    ...(secondarySpec?.breakdown ?? []),
    ...(primaryCoreFilter?.map((f) => f.dimension) ?? []),
    ...(secondarySpec?.filter?.map((f) => f.dimension) ?? []),
  ]) {
    if (dimensionMetaById[dimension]?.pseudoDimensionConfig?.type === 'TopNBreakdown') {
      throw new Error(`Ranked dimension ${dimension} requires the host's top-N query planner.`);
    }
  }
  if (!primaryEntry || !primaryMeta) {
    return null;
  }

  const effectiveTitleKey =
    chartConfig.titleKeyByGranularity?.[chartContext.granularity] ?? chartConfig.titleKey;
  const effectiveTooltipKey =
    chartConfig.definitionTooltipKeyByGranularity?.[chartContext.granularity] ??
    chartConfig.definitionTooltipKey;

  const resolvedTitle =
    chartConfig.titleLabel ?? (effectiveTitleKey ? host.translate(effectiveTitleKey) : undefined);
  const resolvedTooltip =
    chartConfig.tooltipLabel ??
    (effectiveTooltipKey ? host.translate(effectiveTooltipKey) : undefined);

  const shared = {
    resource: overriddenPrimary.resource,
    metricMeta: primaryMeta,
    computedMetric: isCoreComputedMetricSpec(primaryEntry.metric) ? primaryEntry.metric : undefined,
    metricMetaById,
    dimensionMetaById,
    timeSpec: overriddenPrimary.timeSpec,
    granularity: overriddenPrimary.granularity,
    breakdown: overriddenPrimary.breakdown,
    filter: primaryCoreFilter,
    limit: overriddenPrimary.limit,
    summaryTypes: chartConfig.summaryTypes,
    fetchComparison: chartConfig.fetchComparison,
    titleOverride: resolvedTitle,
    tooltipOverride: resolvedTooltip,
    chartBanner: chartConfig.chartBanner,
    chartControl,
    headerActionItems,
    footerContent,
    chartStyleMode: chartConfig.chartStyleMode,
    height: chartConfig.chartHeight,
    renderCardChrome,
    onSelectChartRegion,
    onBundleUpdated,
  };
  const overlays = {
    constantBand: chartConfig.constantBand,
    quotaOverlay: resolvedQuotaOverlay ?? null,
    benchmarkOverlay: chartConfig.benchmarkOverlay,
    annotations: chartConfig.annotations,
    enabledAnnotationIds: chartConfig.enabledAnnotationIds,
    xAxisBounds,
  };
  if (resolvedChartType === CoreAnalyticsChartType.MultiMetricSpline) {
    if (!secondarySpec) {
      throw new Error('Configured multi-metric charts require a secondary metric.');
    }
    return (
      <AnalyticsChart
        {...shared}
        {...overlays}
        chartType={resolvedChartType}
        secondaryMetricSpec={secondarySpec}
      />
    );
  }
  if (secondarySpec) {
    throw new Error('Secondary metrics require a multi-metric spline chart.');
  }
  return resolvedChartType === CoreAnalyticsChartType.Spline ? (
    <AnalyticsChart {...shared} {...overlays} chartType={resolvedChartType} />
  ) : (
    <AnalyticsChart {...shared} chartType={resolvedChartType} />
  );
};

export const getTabSummarySpec = <TTotal, TBreakdown>(
  summarySpec: CoreTabSummarySelectionSpec<TTotal, TBreakdown> | undefined,
  defaultSummarySpec: CoreTabSummarySelectionSpec<TTotal, TBreakdown>,
): CoreTabSummarySelectionSpec<TTotal, TBreakdown> =>
  getCoreTabSummarySpec(summarySpec, defaultSummarySpec);

export type GenericSankeyChartProps = AnalyticsSankeyChartProps;
export const GenericSankeyChart: FC<GenericSankeyChartProps> = (props) => (
  <AnalyticsSankeyChart {...props} />
);

export type GenericTreemapChartProps = AnalyticsTreemapChartProps;
export const GenericTreemapChart: FC<GenericTreemapChartProps> = (props) => (
  <AnalyticsTreemapChart {...props} />
);
