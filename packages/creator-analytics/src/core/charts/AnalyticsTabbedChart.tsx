import React, { type FC, type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  ChartAbnormalStatus,
  TabbedChartsCardContainer,
  type ChartStyleMode,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import type { CoreQueryFilter } from '../client/gatewayClient';
import { CoreNumberContext } from '../formatters/numberFormatters';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../host/useCoreChartPresentation';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
import { resolveEffectiveMetricQuery } from '../state/effectiveMetricQuery';
import {
  CoreChartSummaryType,
  type CoreCompoundSingleMetricSummaryType,
  type DimensionMetadata,
  type MetricMetadata,
} from '../types/metadata';
import type { AnalyticsChartResource, AnalyticsGranularity } from '../types/protocol';
import type {
  CoreComparisonRangeSpec,
  CoreComparisonRangeTimeSpec,
} from '../utils/comparisonRange';
import {
  AnalyticsChartBody,
  CoreAnalyticsChartType,
  resolveChartHeaderActions,
  useCoreChartData,
  type CoreChartDataBundle,
} from './AnalyticsChart';
import { useChartAnnotations } from './useChartAnnotations';

const EMPTY_TAB_BREAKDOWN: readonly string[] = [];

export type CoreChartTabSpec = {
  /** Optional per-tab wire overrides, already resolved against the shared surface. */
  readonly effectiveQuery?: ReturnType<typeof resolveEffectiveMetricQuery>;
  readonly key: string;
  readonly chartKey?: string;
  readonly metricMeta: MetricMetadata;
  readonly labelOverride?: string;
  readonly tooltipOverride?: string;
  readonly chartType?: CoreAnalyticsChartType;
  readonly tabSummaryType?: CoreCompoundSingleMetricSummaryType;
  readonly filter?: readonly CoreQueryFilter[];
  readonly fixedBreakdown?: readonly string[];
};

type TabQuery = {
  readonly tab: CoreChartTabSpec;
  readonly effective: ReturnType<typeof resolveEffectiveMetricQuery>;
  readonly resource: AnalyticsChartResource;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly enabled: boolean;
};

type TabSummaryObserverProps = {
  readonly query: TabQuery;
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly summaryOnly: boolean;
  readonly onBundleReady: (query: TabQuery, bundle: CoreChartDataBundle) => void;
};

const TabDataBridge: FC<TabSummaryObserverProps> = ({
  query,
  fetchComparison,
  summaryOnly,
  onBundleReady,
}) => {
  const { tab, effective, resource, dimensionMetaById, enabled } = query;
  const selectedSummary = useMemo(() => {
    const first = tab.tabSummaryType ?? tab.metricMeta.defaultTotalSummaryTypes?.[0];
    return [
      first &&
      first.type !== CoreChartSummaryType.TopBreakdown &&
      first.type !== CoreChartSummaryType.QuotaPercentageUsage
        ? first
        : { type: CoreChartSummaryType.Average },
    ];
  }, [tab]);
  const resolvedComparison = useMemo(
    () => fetchComparison && { ...fetchComparison, granularity: effective.granularity },
    [fetchComparison, effective.granularity],
  );
  const bundle = useCoreChartData({
    chartType: tab.chartType,
    summaryTypes: selectedSummary,
    numberContext: CoreNumberContext.TabSummary,
    periodSummaryOnly: summaryOnly && selectedSummary[0].type === CoreChartSummaryType.Average,
    resource,
    metricMeta: tab.metricMeta,
    dimensionMetaById,
    ...effective,
    fetchComparison: resolvedComparison,
    enabled,
  });
  React.useEffect(() => {
    onBundleReady(query, bundle);
  }, [bundle, onBundleReady, query]);
  return null;
};

export type CoreTabSummarySelectionSpec<TTotal = unknown, TBreakdown = unknown> = {
  readonly totalSummaryTypes: readonly TTotal[];
  readonly perBreakdownSummaryTypes: readonly TBreakdown[];
  readonly aggregatedBreakdownSummaryTypes: readonly unknown[];
};

export const getCoreTabSummarySpec = <TTotal, TBreakdown>(
  summarySpec: CoreTabSummarySelectionSpec<TTotal, TBreakdown> | undefined,
  defaultSummarySpec: CoreTabSummarySelectionSpec<TTotal, TBreakdown>,
): CoreTabSummarySelectionSpec<TTotal, TBreakdown> => {
  if (summarySpec === undefined) {
    return defaultSummarySpec;
  }
  if (summarySpec.totalSummaryTypes.length > 0) {
    return {
      totalSummaryTypes: summarySpec.totalSummaryTypes.slice(0, 1),
      perBreakdownSummaryTypes: [],
      aggregatedBreakdownSummaryTypes: [],
    };
  }
  if (summarySpec.perBreakdownSummaryTypes.length > 0) {
    return {
      totalSummaryTypes: [],
      perBreakdownSummaryTypes: summarySpec.perBreakdownSummaryTypes.slice(0, 1),
      aggregatedBreakdownSummaryTypes: [],
    };
  }
  return {
    totalSummaryTypes: [],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  };
};

export type AnalyticsTabbedChartProps = {
  readonly resource: AnalyticsChartResource;
  readonly tabs: readonly CoreChartTabSpec[];
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly enabledAnnotationIds?: readonly string[];
  readonly titleLabel?: string;
  readonly titleTooltipLabel?: string;
  readonly titleSuffix?: ReactNode;
  readonly slots?: SingleChartCardContainerProps['slots'];
  readonly defaultActiveTabKey?: string;
  readonly activeTabKey?: string;
  readonly onActiveTabChanged?: (tabKey: string) => void;
  readonly chartControl?: ReactNode;
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly headerActions?: ReactNode;
  readonly footerContent?: ReactNode;
  readonly chartStyleMode?: ChartStyleMode;
  readonly height?: number;
  readonly enabled?: boolean;
};

export const AnalyticsTabbedChart: FC<AnalyticsTabbedChartProps> = ({
  resource,
  tabs,
  dimensionMetaById,
  timeSpec,
  granularity,
  breakdown = EMPTY_TAB_BREAKDOWN,
  filter,
  fetchComparison,
  enabledAnnotationIds,
  titleLabel,
  titleTooltipLabel,
  titleSuffix,
  slots,
  defaultActiveTabKey,
  activeTabKey: controlledActiveTabKey,
  onActiveTabChanged,
  chartControl,
  headerActionItems,
  headerActions,
  footerContent,
  chartStyleMode,
  height,
  enabled = true,
}) => {
  const host = useOptionalAnalyticsHost();
  const { translate } = useCoreChartPresentation();
  const [uncontrolledTabKey, setUncontrolledTabKey] = useState<string>(
    () => defaultActiveTabKey ?? tabs[0]?.key ?? '',
  );

  const resolvedActiveTabKey = useMemo(() => {
    const candidate = controlledActiveTabKey ?? uncontrolledTabKey;
    if (tabs.some((tab) => tab.key === candidate)) {
      return candidate;
    }
    return tabs[0]?.key ?? '';
  }, [controlledActiveTabKey, tabs, uncontrolledTabKey]);

  const handleTabChange = useCallback(
    (nextKey: string) => {
      if (controlledActiveTabKey === undefined) {
        setUncontrolledTabKey(nextKey);
      }
      onActiveTabChanged?.(nextKey);
    },
    [controlledActiveTabKey, onActiveTabChanged],
  );

  // A tab key can survive changes to filters, dates, resource or host scope. Only pair a
  // bridge result with the query that produced it, including the render before its effect runs.
  const queries = useMemo(
    () =>
      tabs.map((tab) => ({
        tab,
        resource,
        dimensionMetaById,
        enabled,
        queryScopeKey: host?.queryScopeKey,
        gateway: host?.queryGatewayClient,
        effective:
          tab.effectiveQuery ??
          resolveEffectiveMetricQuery(
            tab.metricMeta,
            { timeSpec, granularity, breakdown, filter },
            { additionalFilters: tab.filter, fixedBreakdown: tab.fixedBreakdown },
          ),
      })),
    [
      tabs,
      resource,
      dimensionMetaById,
      enabled,
      host?.queryScopeKey,
      host?.queryGatewayClient,
      timeSpec,
      granularity,
      breakdown,
      filter,
    ],
  );
  const [bundlesByKey, setBundlesByKey] = useState<
    Readonly<Record<string, { query: TabQuery; bundle: CoreChartDataBundle } | undefined>>
  >({});

  const handleBundleReady = useCallback((query: TabQuery, bundle: CoreChartDataBundle) => {
    const { key } = query.tab;
    setBundlesByKey((prev) =>
      prev[key]?.query === query && prev[key].bundle === bundle
        ? prev
        : { ...prev, [key]: { query, bundle } },
    );
  }, []);

  const [activated, setActivated] = useState<ReadonlySet<string>>(
    () => new Set([resolvedActiveTabKey]),
  );
  // Remember controlled changes as well as clicks, without an extra post-commit effect.
  if (!activated.has(resolvedActiveTabKey)) {
    setActivated(new Set([...activated, resolvedActiveTabKey]));
  }
  const containerTabSpecs = useMemo(
    () =>
      queries.map((query) => {
        const { tab } = query;
        const entry = bundlesByKey[tab.key];
        const bundle = entry?.query === query ? entry.bundle : undefined;
        const spec = bundle?.chartSummarySpecs[0];
        const showStatus = activated.has(tab.key) || tab.key === resolvedActiveTabKey;
        return {
          key: tab.key,
          description: tab.labelOverride ?? translate(tab.metricMeta.localizedName),
          tooltip: tab.tooltipOverride,
          summaryValue: spec?.summaryValue ?? '',
          comparisonChipSpec: spec?.comparisonChipSpec,
          startSummaryIcon: spec?.startSummaryIcon,
          abnormalState: showStatus
            ? (bundle?.abnormalState ??
              (!bundle ? { status: ChartAbnormalStatus.Loading } : undefined))
            : undefined,
        };
      }),
    [activated, bundlesByKey, resolvedActiveTabKey, queries, translate],
  );

  const activeQuery = queries.find(({ tab }) => tab.key === resolvedActiveTabKey);
  const activeTab = activeQuery?.tab;
  const activeEntry = bundlesByKey[resolvedActiveTabKey];
  const activeBundle = activeEntry?.query === activeQuery ? activeEntry?.bundle : undefined;

  const metricTitle = activeTab ? translate(activeTab.metricMeta.localizedName) : '';

  const activeBreakdown = activeQuery?.effective.breakdown ?? EMPTY_TAB_BREAKDOWN;

  const chartType = activeTab?.chartType ?? CoreAnalyticsChartType.Spline;
  const supportsAnnotations =
    chartType === CoreAnalyticsChartType.Spline ||
    chartType === CoreAnalyticsChartType.MultiMetricSpline;
  const annotations = useChartAnnotations({
    resource,
    metricId: activeTab?.metricMeta.id,
    // On first activation the bridge can still hold only the tab's period summary.
    bundle: activeBundle?.series.length ? activeBundle : undefined,
    breakdown: activeBreakdown,
    enabledAnnotationIds: supportsAnnotations ? enabledAnnotationIds : undefined,
    enabled,
  });

  return (
    <>
      {queries.map((query) => (
        <TabDataBridge
          key={query.tab.key}
          query={query}
          fetchComparison={fetchComparison}
          summaryOnly={!activated.has(query.tab.key)}
          onBundleReady={handleBundleReady}
        />
      ))}
      <TabbedChartsCardContainer
        titleLabel={titleLabel ?? metricTitle}
        titleTooltipLabel={titleTooltipLabel}
        titleSuffix={titleSuffix}
        slots={slots}
        tabSpecs={containerTabSpecs}
        activeTabKey={resolvedActiveTabKey}
        onActiveTabChanged={handleTabChange}
        chartControl={chartControl}
        headerActionItems={headerActionItems}
        headerActions={
          activeTab && activeBundle
            ? resolveChartHeaderActions({
                ChartActions: host?.ChartActions,
                headerActions,
                headerActionItems,
                resource,
                metricMeta: activeTab.metricMeta,
                dimensionMetaById,
                title: activeTab.labelOverride ?? metricTitle,
                tabKey: activeTab.key,
                chartKey: activeTab.chartKey,
                chartType,
                breakdown: activeBreakdown,
                limit: activeQuery.effective.limit,
                enabledAnnotationIds: supportsAnnotations ? enabledAnnotationIds : undefined,
                bundle: activeBundle,
              })
            : headerActions
        }
        footerContent={footerContent}>
        {activeTab ? (
          <AnalyticsChartBody
            chartType={chartType}
            metricMeta={activeTab.metricMeta}
            series={activeBundle?.series ?? []}
            alignedComparisonSeries={activeBundle?.alignedComparisonSeries ?? []}
            durationBucketKind={activeBundle?.durationBucketKind}
            granularity={activeBundle?.granularity ?? granularity}
            breakdownDimensions={activeBreakdown}
            filter={activeBundle?.filter}
            annotations={annotations}
            chartStyleMode={chartStyleMode}
            height={height}
          />
        ) : null}
      </TabbedChartsCardContainer>
    </>
  );
};

export type AnalyticsSurfaceTabbedChartProps = Omit<
  AnalyticsTabbedChartProps,
  'timeSpec' | 'granularity' | 'breakdown' | 'filter' | 'fetchComparison'
> & {
  readonly additionalFilters?: readonly CoreQueryFilter[];
  readonly disableSurfaceBreakdown?: boolean;
  readonly disableComparison?: boolean;
};

export const AnalyticsSurfaceTabbedChart: FC<AnalyticsSurfaceTabbedChartProps> = ({
  additionalFilters,
  disableSurfaceBreakdown = false,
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

  const mergedFilter = useMemo(() => {
    if (!additionalFilters || additionalFilters.length === 0) {
      return surface.queryFilters;
    }
    return [...surface.queryFilters, ...additionalFilters];
  }, [additionalFilters, surface.queryFilters]);

  const fetchComparison: CoreComparisonRangeSpec | undefined = useMemo(() => {
    if (disableComparison || !surface.comparison.enabled) {
      return undefined;
    }
    return {
      granularity: surface.granularity,
      relativeOffset: surface.comparison.relativeOffset,
      customStartDate: surface.comparison.customStartDate,
    };
  }, [
    disableComparison,
    surface.comparison.customStartDate,
    surface.comparison.enabled,
    surface.comparison.relativeOffset,
    surface.granularity,
  ]);

  return (
    <AnalyticsTabbedChart
      {...rest}
      timeSpec={timeSpec}
      granularity={surface.granularity}
      breakdown={disableSurfaceBreakdown ? EMPTY_TAB_BREAKDOWN : surface.breakdown}
      filter={mergedFilter}
      fetchComparison={fetchComparison}
    />
  );
};

export default AnalyticsTabbedChart;
