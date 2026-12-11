import React, { type FC, type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  ChartAbnormalStatus,
  TabbedChartsCardContainer,
  type ChartStyleMode,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import type { CoreQueryFilter } from '../client/gatewayClient';
import { CoreNumberContext } from '../formatters/numberFormatters';
import { useCoreChartPresentation } from '../host/useCoreChartPresentation';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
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
import { supportsCoreMetricDimension } from '../utils/metricVariant';
import { getClosestAllowedGranularity } from '../utils/seriesGranularities';
import {
  AnalyticsChartBody,
  CoreAnalyticsChartType,
  useCoreChartData,
  type CoreChartDataBundle,
} from './AnalyticsChart';

const EMPTY_TAB_BREAKDOWN: readonly string[] = [];

export type CoreChartTabSpec = {
  readonly key: string;
  readonly metricMeta: MetricMetadata;
  readonly labelOverride?: string;
  readonly tooltipOverride?: string;
  readonly chartType?: CoreAnalyticsChartType;
  readonly tabSummaryType?: CoreCompoundSingleMetricSummaryType;
  readonly filter?: readonly CoreQueryFilter[];
  readonly fixedBreakdown?: readonly string[];
};

type SingleTabDataParams = {
  readonly tab: CoreChartTabSpec;
  readonly resource: AnalyticsChartResource;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown: readonly string[];
  readonly baseFilter: readonly CoreQueryFilter[] | undefined;
  readonly fetchComparison: CoreComparisonRangeSpec | undefined;
  readonly enabled: boolean;
  readonly summaryOnly: boolean;
};

const useSingleTabData = ({
  tab,
  resource,
  dimensionMetaById,
  timeSpec,
  granularity,
  breakdown,
  baseFilter,
  fetchComparison,
  enabled,
  summaryOnly,
}: SingleTabDataParams): CoreChartDataBundle => {
  const effectiveGranularity = useMemo(
    () =>
      getClosestAllowedGranularity({
        startDate: timeSpec.startTime,
        endDate: timeSpec.endTime,
        granularity,
        supportedGranularities: tab.metricMeta.supportedGranularities,
      }),
    [granularity, tab.metricMeta.supportedGranularities, timeSpec.endTime, timeSpec.startTime],
  );

  const effectiveBreakdown = useMemo(() => {
    if (tab.fixedBreakdown) {
      return tab.fixedBreakdown;
    }
    return breakdown.filter((dim) => supportsCoreMetricDimension(tab.metricMeta, dim));
  }, [breakdown, tab.fixedBreakdown, tab.metricMeta]);

  const mergedFilter = useMemo(() => {
    const supportedBase = (baseFilter ?? []).filter((f) =>
      supportsCoreMetricDimension(tab.metricMeta, f.dimension),
    );
    if (!tab.filter || tab.filter.length === 0) {
      return supportedBase;
    }
    return [...supportedBase, ...tab.filter];
  }, [baseFilter, tab.filter, tab.metricMeta]);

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
    () => fetchComparison && { ...fetchComparison, granularity: effectiveGranularity },
    [fetchComparison, effectiveGranularity],
  );
  const canFetchSummary =
    tab.metricMeta.supportsPeriodSummary &&
    selectedSummary[0].type === CoreChartSummaryType.Average;
  return useCoreChartData({
    chartType: tab.chartType,
    summaryTypes: selectedSummary,
    numberContext: CoreNumberContext.TabSummary,
    periodSummaryOnly: summaryOnly,
    resource,
    metricMeta: tab.metricMeta,
    dimensionMetaById,
    timeSpec,
    granularity: effectiveGranularity,
    breakdown: effectiveBreakdown,
    filter: mergedFilter,
    fetchComparison: resolvedComparison,
    enabled: enabled && (!summaryOnly || canFetchSummary),
  });
};

type TabSummaryObserverProps = SingleTabDataParams & {
  readonly onBundleReady: (key: string, bundle: CoreChartDataBundle) => void;
};

const TabDataBridge: FC<TabSummaryObserverProps> = ({ onBundleReady, ...params }) => {
  const bundle = useSingleTabData(params);
  React.useEffect(() => {
    onBundleReady(params.tab.key, bundle);
  }, [bundle, onBundleReady, params.tab.key]);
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

  const [bundlesByKey, setBundlesByKey] = useState<
    Readonly<Record<string, CoreChartDataBundle | undefined>>
  >({});

  const handleBundleReady = useCallback((key: string, bundle: CoreChartDataBundle) => {
    setBundlesByKey((prev) => (prev[key] === bundle ? prev : { ...prev, [key]: bundle }));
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
      tabs.map((tab) => {
        const bundle = bundlesByKey[tab.key];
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
    [activated, bundlesByKey, resolvedActiveTabKey, tabs, translate],
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.key === resolvedActiveTabKey) ?? tabs[0],
    [resolvedActiveTabKey, tabs],
  );

  const activeBundle = activeTab ? bundlesByKey[activeTab.key] : undefined;

  const resolvedTitleLabel = useMemo(
    () => titleLabel ?? (activeTab ? translate(activeTab.metricMeta.localizedName) : ''),
    [activeTab, titleLabel, translate],
  );

  const activeBreakdown = useMemo(() => {
    if (!activeTab) {
      return [];
    }
    if (activeTab.fixedBreakdown) {
      return activeTab.fixedBreakdown;
    }
    return breakdown.filter((dim) => supportsCoreMetricDimension(activeTab.metricMeta, dim));
  }, [activeTab, breakdown]);

  return (
    <>
      {tabs.map((tab) => (
        <TabDataBridge
          key={tab.key}
          tab={tab}
          resource={resource}
          dimensionMetaById={dimensionMetaById}
          timeSpec={timeSpec}
          granularity={granularity}
          breakdown={breakdown}
          baseFilter={filter}
          fetchComparison={fetchComparison}
          summaryOnly={tab.key !== resolvedActiveTabKey && !activated.has(tab.key)}
          enabled={enabled}
          onBundleReady={handleBundleReady}
        />
      ))}
      <TabbedChartsCardContainer
        titleLabel={resolvedTitleLabel}
        titleTooltipLabel={titleTooltipLabel}
        titleSuffix={titleSuffix}
        slots={slots}
        tabSpecs={containerTabSpecs}
        activeTabKey={resolvedActiveTabKey}
        onActiveTabChanged={handleTabChange}
        chartControl={chartControl}
        headerActionItems={headerActionItems}
        headerActions={headerActions}
        footerContent={footerContent}>
        {activeTab ? (
          <AnalyticsChartBody
            chartType={activeTab.chartType ?? CoreAnalyticsChartType.Spline}
            metricMeta={activeTab.metricMeta}
            series={activeBundle?.series ?? []}
            alignedComparisonSeries={activeBundle?.alignedComparisonSeries ?? []}
            durationBucketKind={activeBundle?.durationBucketKind}
            granularity={activeBundle?.granularity ?? granularity}
            breakdownDimensions={activeBreakdown}
            filter={activeBundle?.filter}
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
