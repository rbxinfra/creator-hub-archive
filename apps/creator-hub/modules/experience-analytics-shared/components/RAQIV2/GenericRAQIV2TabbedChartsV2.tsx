'use memo';

import React, { useCallback, useMemo, useState } from 'react';
import { TabbedChartsCardContainer } from '@rbx/analytics-ui';
import { Grid, makeStyles } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import type { ChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import type GenericCsvExporter from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import TimeSeriesChartExporter from '@modules/charts-generic/charts/exporters/TimeSeriesChartExporter';
import { getSummarySpec } from '@modules/charts-generic/charts/hooks/useChartSummarySpecs';
import { NumberContext } from '@modules/charts-generic/charts/numberFormatters';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import useLocale from '@modules/charts-generic/context/useLocale';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import type { RAQIV2SummarySpec } from '../../adapters/genericRAQIV2ChartSummaryAdapter';
import {
  getDefaultSummarySpec,
  noSummarySpec,
} from '../../adapters/genericRAQIV2ChartSummaryAdapter';
import { getPredefinedChartKey } from '../../constants/RAQIV2PredefinedChartConfig';
import {
  type AnalyticsRequestEligibility,
  AnalyticsRequestEligibilityContext,
  type AnalyticsRequestTrigger,
  useAnalyticsRequestEligibility,
} from '../../context/AnalyticsRequestEligibilityContext';
import {
  AnalyticsVisibilityContext,
  createGatedAnalyticsVisibility,
  useAnalyticsVisibility,
} from '../../context/AnalyticsVisibilityContext';
import { RequestedBenchmarkBannerTargetsGate } from '../../context/RequestedBenchmarkBannerTargetsContext';
import useChartTimeSeriesAnnotations from '../../hooks/useChartTimeSeriesAnnotations';
import useCurrentAnnotationsBundleProvider from '../../hooks/useCurrentAnnotationsBundleProvider';
import useRAQIV2TabSummaries from '../../hooks/useRAQIV2TabSummaries';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import type GenericRAQIV2ChartProps from '../../types/GenericRAQIV2ChartProps';
import type RAQIV2ChartSpec from '../../types/RAQIV2ChartSpec';
import {
  brandUserSuppliedText,
  getMetricLabelFromMetricLike,
} from '../../utils/metricLikeSemantics';
import ChartActionsSlot from './ChartActionsSlot';
import chartTypeToGenericRAQIV2Chart from './chartTypeToGenericRAQIV2Chart';
import genericChartStateToChartAbnormalState from './genericChartStateToChartAbnormalState';
import useMetricOwnershipWatermarkSlots from './useMetricOwnershipWatermarkSlots';

export type GenericRAQIV2TabbedChartSpec<TTabKey> = {
  key: TTabKey;
  chartType: ChartType;
  tabLabel: FormattedText;
} & GenericRAQIV2ChartProps;

export type GenericRAQIV2TabbedChartsProps<TTabKey extends string | number> = {
  tabs: NonEmptyArray<GenericRAQIV2TabbedChartSpec<TTabKey>>;
  title: FormattedText;
  definitionTooltip?: FormattedText;
  titleSuffix?: React.ReactNode;
  ignoreCache?: boolean;
  chartControl?: React.JSX.Element | null;
  footerContent?: React.ReactNode;
};

// Pick one summary type to use for tab summary from the summary spec
export const getTabSummarySpec = (
  summarySpec: RAQIV2SummarySpec | undefined,
  spec: RAQIV2ChartSpec,
): RAQIV2SummarySpec => {
  if (summarySpec === undefined) {
    return getDefaultSummarySpec(spec);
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
  return noSummarySpec;
};

export const shouldLoadFullChartForTabSummary = <TTabKey extends string | number>(
  tab: GenericRAQIV2TabbedChartSpec<TTabKey>,
): boolean => tab.quotaConfig?.type === 'Metric';

// Only these triggers mean the deferral rollout is active for this card. A card that is still
// waiting (`null`) also defers, so it does not mount every tab the moment it becomes eligible.
const DeferringRequestTriggers: ReadonlySet<AnalyticsRequestTrigger | null> = new Set([
  null,
  'viewport',
  'tab-selection',
]);

// A tab whose chart mounts only once selected reports that selection as its request trigger.
const TabSelectionEligibility: AnalyticsRequestEligibility = {
  isEligible: true,
  trigger: 'tab-selection',
};

const useStyles = makeStyles()(() => ({
  nonActiveChartContainer: {
    display: 'none',
  },
}));

const GenericRAQIV2TabbedChartsV2 = <TTabKey extends string | number>({
  tabs,
  title,
  definitionTooltip,
  titleSuffix,
  chartControl,
  footerContent,
  ignoreCache,
}: GenericRAQIV2TabbedChartsProps<TTabKey>) => {
  const {
    classes: { nonActiveChartContainer },
  } = useStyles();
  const locale = useLocale();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const cardEligibility = useAnalyticsRequestEligibility();
  const shouldDeferInactiveTabs = DeferringRequestTriggers.has(cardEligibility.trigger);
  // Before the card is eligible, a selected tab waits with the card rather than requesting early.
  const selectedTabEligibility = cardEligibility.isEligible
    ? TabSelectionEligibility
    : cardEligibility;
  const parentVisibility = useAnalyticsVisibility();
  const [activeTabKey, setActiveTabKey] = useState<TTabKey>(tabs[0].key);
  const [activatedTabKeys, setActivatedTabKeys] = useState<ReadonlySet<TTabKey>>(
    () => new Set([tabs[0].key]),
  );
  // If the active tab is no longer present after the tabs prop changes, fall back to the first tab.
  const currentTabKey = tabs.some((tab) => tab.key === activeTabKey) ? activeTabKey : tabs[0].key;

  // Reconcile during render rather than in an effect so a removed active key is
  // replaced, and the fallback tab stays mounted, without an extra commit.
  if (currentTabKey !== activeTabKey) {
    setActiveTabKey(currentTabKey);
  }
  if (!activatedTabKeys.has(currentTabKey)) {
    setActivatedTabKeys(new Set([...activatedTabKeys, currentTabKey]));
  }

  // A hidden tab's chart is mounted but can't be seen, so it's visible only while active. Each
  // selection gives every tab a new source fixed to whether it's selected. A chart reads its
  // source from context during commit, so a tab's chart mounting on selection starts its attempt
  // as visible rather than waiting for an effect in this parent, which runs after the chart's own.
  const tabVisibilities = useMemo(
    () =>
      parentVisibility === null
        ? null
        : new Map(
            tabs.map((tab) => [
              tab.key,
              createGatedAnalyticsVisibility(parentVisibility, tab.key === currentTabKey),
            ]),
          ),
    [currentTabKey, parentVisibility, tabs],
  );

  const [tabChartData, setTabChartData] = useState<
    Map<
      TTabKey,
      {
        chartState: GenericChartState;
        summaryItems: ChartSummaryItemSpec[];
        exporter: GenericCsvExporter;
      }
    >
  >(new Map());
  const fullChartSummaryTabKeys = useMemo(
    () => new Set(tabs.filter(shouldLoadFullChartForTabSummary).map((tab) => tab.key)),
    [tabs],
  );
  const tabSummaryRequests = useMemo(
    () =>
      tabs.flatMap((tab) => {
        if (
          !shouldDeferInactiveTabs ||
          tab.key === tabs[0].key ||
          fullChartSummaryTabKeys.has(tab.key)
        ) {
          return [];
        }
        const summarySpec = getTabSummarySpec(undefined, tab.spec);
        const hasSummary =
          summarySpec.totalSummaryTypes.length > 0 ||
          summarySpec.perBreakdownSummaryTypes.length > 0 ||
          summarySpec.aggregatedBreakdownSummaryTypes.length > 0;
        return hasSummary
          ? [
              {
                key: tab.key,
                spec: tab.spec,
                summarySpec,
                componentKey: tab.chartConfig ? getPredefinedChartKey(tab.chartConfig) : undefined,
                comparison: tab.comparison,
                overlays: tab.overlays,
                ignoreCache: tab.ignoreCache ?? ignoreCache,
                inRoundedComparisonChipContext: tab.inRoundedComparisonChipContext,
              },
            ]
          : [];
      }),
    [fullChartSummaryTabKeys, ignoreCache, shouldDeferInactiveTabs, tabs],
  );
  const tabSummaryData = useRAQIV2TabSummaries(tabSummaryRequests);
  const onActiveTabChanged = useCallback(
    (tabKey: string | number) => {
      const nextTabKey = tabs.find((tab) => tab.key === tabKey)?.key;
      if (nextTabKey === undefined) {
        return;
      }
      setActivatedTabKeys((current) => {
        if (current.has(nextTabKey)) {
          return current;
        }
        return new Set([...current, nextTabKey]);
      });
      setActiveTabKey(nextTabKey);
    },
    [tabs],
  );

  const tabSpecs = useMemo(() => {
    return tabs.map((tab) => {
      const chartData = tabChartData.get(tab.key);
      const summaryData = tabSummaryData.get(tab.key);
      const shouldUseChartSummary =
        summaryData !== undefined &&
        summaryData.summaryItems.length > 0 &&
        (chartData === undefined ||
          chartData.chartState.isDataLoading ||
          chartData.summaryItems.length === 0);
      const summaryItems = shouldUseChartSummary
        ? (summaryData?.summaryItems ?? chartData?.summaryItems ?? [])
        : (chartData?.summaryItems ?? []);

      // NOTE(shumingxu, 02/20/2024): getTabSummarySpec prioritizes totalSummaryTypes over perBreakdownSummaryTypes
      // so most charts will only have one summary value. In the case of perBreakdownSummaryTypes, we will only use the first breakdown.
      const summarySpec = summaryItems.length
        ? getSummarySpec({
            item: summaryItems[0],
            translate: translationDependencies.translate,
            locale,
            summaryValueContext: NumberContext.TabSummary,
          })
        : null;

      const chartState = shouldUseChartSummary
        ? (summaryData ??
          chartData?.chartState ?? {
            isDataLoading: true,
            isUserForbidden: false,
            isResponseFailed: false,
          })
        : (chartData?.chartState ??
          summaryData ?? {
            isDataLoading: true,
            isUserForbidden: false,
            isResponseFailed: false,
          });

      return {
        key: tab.key,
        summaryValue: summarySpec?.summaryValue ?? '',
        description: tab.tabLabel,
        comparisonChipSpec: summarySpec?.comparisonChipSpec,
        abnormalState: genericChartStateToChartAbnormalState({
          state: chartState,
          // While the label comes from the summary query, the newly mounted full
          // chart's empty exporter only means it is still loading.
          hasNoData:
            !shouldUseChartSummary && !chartState.isDataLoading && chartData?.exporter.hasEmptyData,
          translate: translationDependencies.translate,
          tPendingTranslation: translationDependencies.tPendingTranslation,
        }),
        chartBanner: tab.chartBanner,
      };
    });
  }, [
    tabs,
    tabChartData,
    tabSummaryData,
    translationDependencies.translate,
    translationDependencies.tPendingTranslation,
    locale,
  ]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.key === currentTabKey) ?? tabs[0],
    [currentTabKey, tabs],
  );
  const activeTabMetric = activeTab.spec.metric;
  const activeTabMetricLabel = useMemo(
    () => getMetricLabelFromMetricLike(activeTabMetric, translationDependencies),
    [activeTabMetric, translationDependencies],
  );
  const ownershipWatermarkSlots = useMetricOwnershipWatermarkSlots(activeTab.spec);
  const { getCurrentSupportedAnnotations } = useCurrentAnnotationsBundleProvider(
    activeTab.spec.resource.type,
  );
  const { timeSeriesAnnotations: activeTabTimeSeriesAnnotations } = useChartTimeSeriesAnnotations({
    metric: activeTabMetric,
    getCurrentSupportedAnnotations,
    chartBreakdown: activeTab.spec.breakdown,
    chartFilter: activeTab.spec.filter,
  });

  const onChartDataUpdatedCallbacks = useMemo(() => {
    return tabs.map(({ key }) => {
      return ({
        chartState,
        summaryItems,
        exporter,
      }: {
        chartState: GenericChartState;
        summaryItems: ChartSummaryItemSpec[];
        exporter: GenericCsvExporter;
      }) => {
        setTabChartData((prev) => {
          const newMap = new Map(prev);
          newMap.set(key, { chartState, summaryItems, exporter });
          return newMap;
        });
      };
    });
  }, [tabs]);

  const chartComponent = useMemo(() => {
    return tabs.flatMap(({ key, ...tab }, idx) => {
      if (
        shouldDeferInactiveTabs &&
        key !== currentTabKey &&
        !activatedTabKeys.has(key) &&
        !fullChartSummaryTabKeys.has(key)
      ) {
        return [];
      }
      if (tab.chartType === ChartType.MultipleMetricSpline) {
        throw new Error('MultipleMetricSpline is not supported in GenericRAQIV2TabbedCharts');
      }
      if (tab.chartType === ChartType.Table) {
        throw new Error('Table is not supported in GenericRAQIV2TabbedCharts');
      }
      const Chart = chartTypeToGenericRAQIV2Chart(tab.chartType);
      const chart = (
        <Chart
          {...tab}
          ignoreCache={tab.ignoreCache ?? ignoreCache}
          titleKey={undefined}
          definitionTooltipKey={undefined}
          summarySpec={undefined}
          renderWithoutPeripherals
          onChartDataUpdated={onChartDataUpdatedCallbacks[idx]}
        />
      );
      // Same condition as the early return above, minus selection: this chart mounts only
      // because the user selected its tab. Keep the provider in place for the tab's lifetime so
      // the card becoming eligible updates its value instead of remounting the chart.
      const tabVisibility = tabVisibilities?.get(key) ?? null;
      const mountsOnSelection =
        shouldDeferInactiveTabs && key !== tabs[0].key && !fullChartSummaryTabKeys.has(key);
      return [
        <div key={key} className={key === currentTabKey ? undefined : nonActiveChartContainer}>
          {/* Mounted but hidden charts must not raise benchmark banners. */}
          <RequestedBenchmarkBannerTargetsGate active={key === currentTabKey}>
            <AnalyticsVisibilityContext.Provider value={tabVisibility}>
              {mountsOnSelection ? (
                <AnalyticsRequestEligibilityContext.Provider value={selectedTabEligibility}>
                  {chart}
                </AnalyticsRequestEligibilityContext.Provider>
              ) : (
                chart
              )}
            </AnalyticsVisibilityContext.Provider>
          </RequestedBenchmarkBannerTargetsGate>
        </div>,
      ];
    });
  }, [
    activatedTabKeys,
    currentTabKey,
    fullChartSummaryTabKeys,
    ignoreCache,
    nonActiveChartContainer,
    onChartDataUpdatedCallbacks,
    selectedTabEligibility,
    shouldDeferInactiveTabs,
    tabVisibilities,
    tabs,
  ]);

  const exporter = useMemo(() => {
    const activeTabChartData = tabChartData.get(activeTab.key);
    if (activeTabChartData) {
      return activeTabChartData.exporter;
    }

    // If the active tab is not loaded yet, we need to create a dummy exporter with no data
    return new TimeSeriesChartExporter(
      activeTabMetricLabel,
      {
        unit: {
          display: brandUserSuppliedText(''),
        },
        series: [],
        timestamps: [],
      },
      translationDependencies.translate,
      title,
    );
  }, [tabChartData, activeTab.key, activeTabMetricLabel, translationDependencies.translate, title]);

  return (
    <Grid item container direction='column'>
      <Grid item>
        <ChartActionsSlot
          chartConfig={activeTab.chartConfig ?? null}
          spec={activeTab.spec}
          kpiType={activeTabMetricLabel}
          exporter={exporter}
          chartLocation={activeTab.chartLocation}
          visibleTimeSeriesAnnotations={activeTabTimeSeriesAnnotations}>
          {({ headerActionItems }) => (
            <TabbedChartsCardContainer
              titleLabel={title}
              titleTooltipLabel={definitionTooltip}
              titleSuffix={titleSuffix}
              tabSpecs={tabSpecs}
              activeTabKey={currentTabKey}
              onActiveTabChanged={onActiveTabChanged}
              headerActionItems={headerActionItems}
              chartControl={chartControl}
              footerContent={footerContent}
              slots={ownershipWatermarkSlots}>
              {chartComponent}
            </TabbedChartsCardContainer>
          )}
        </ChartActionsSlot>
      </Grid>
    </Grid>
  );
};

export default GenericRAQIV2TabbedChartsV2;
