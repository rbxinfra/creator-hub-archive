'use memo';

import { useMemo, useState } from 'react';
import { TabbedChartsCardContainer, type SelectionCallback } from '@rbx/analytics-ui';
import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { Grid } from '@rbx/ui';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import ChartFooter from '@modules/charts-generic/charts/ChartFooter';
import TimeSeriesChartExporter from '@modules/charts-generic/charts/exporters/TimeSeriesChartExporter';
import { getSummarySpec } from '@modules/charts-generic/charts/hooks/useChartSummarySpecs';
import { NumberContext } from '@modules/charts-generic/charts/numberFormatters';
import { noDataSymbol } from '@modules/charts-generic/components/MetricValue/MetricValue';
import useLocale from '@modules/charts-generic/context/useLocale';
import ChartActionsSlot from '@modules/experience-analytics-shared/components/RAQIV2/ChartActionsSlot';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import GenericRAQIV2SplineChartV2 from '@modules/experience-analytics-shared/components/RAQIV2/GenericRAQIV2SplineChartV2';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import useMetricOwnershipWatermarkSlots from '@modules/experience-analytics-shared/components/RAQIV2/useMetricOwnershipWatermarkSlots';
import { RequestedBenchmarkBannerTargetsGate } from '@modules/experience-analytics-shared/context/RequestedBenchmarkBannerTargetsContext';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import useRAQIV2PredefinedWarnings from '@modules/experience-analytics-shared/hooks/useRAQIV2PredefinedWarnings';
import useRAQIV2Summary from '@modules/experience-analytics-shared/hooks/useRAQIV2Summary';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type GenericRAQIV2ChartProps from '@modules/experience-analytics-shared/types/GenericRAQIV2ChartProps';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import computeRAQIV2SpecOverride from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { brandUserSuppliedText } from '@modules/experience-analytics-shared/utils/metricLikeSemantics';
import { tabbedChartConfigIphEarnings } from './chartConfigs';

const { titleKey, definitionTooltipKey, tabs } = tabbedChartConfigIphEarnings;
type IpMetric = (typeof tabs)[number]['chart']['metric'];
type ChartUpdate = Parameters<NonNullable<GenericRAQIV2ChartProps['onChartDataUpdated']>>[0];

const loadingState = { isDataLoading: true, isResponseFailed: false, isUserForbidden: false };
const totalSummaryType = { type: RAQIV2SummaryType.Total } as const;

const useIpEarningsTotal = (
  metric: IpMetric,
  { resource, filter, timeSpec: { rangeType, startTime, endTime } }: RAQIV2ChartContext,
) => {
  const spec = useMemo(
    () => ({
      metric,
      resource,
      filter,
      // Match the earnings table's cumulative query. Weekly and monthly splines
      // snap to full buckets, so summing their points can include unselected days.
      granularity: RAQIV2MetricGranularity.None,
      timeSpec: { rangeType, startTime, endTime },
      timeAxisBounds: null,
    }),
    [metric, resource, filter, rangeType, startTime, endTime],
  );
  return useRAQIV2Summary(spec, totalSummaryType, undefined, /* showComparisonChip */ false);
};

type Props = {
  chartContext: RAQIV2ChartContext;
  onSelectChartRegion: SelectionCallback<number> | null;
};

const IpEarningsTabbedChart = ({ chartContext, onSelectChartRegion }: Props) => {
  const [activeMetric, setActiveMetric] = useState<IpMetric>(tabs[0].chart.metric);
  const [chartUpdates, setChartUpdates] = useState<Partial<Record<IpMetric, ChartUpdate>>>({});
  const { translate, tPendingTranslation } = useRAQIV2TranslationDependencies();
  const locale = useLocale();
  const earningsTotal = useIpEarningsTotal(tabs[0].chart.metric, chartContext);
  const salesTotal = useIpEarningsTotal(tabs[1].chart.metric, chartContext);

  const chartSpecs = useMemo(
    () =>
      tabs.map(({ chart, tabLabel }) => ({
        chart,
        tabLabel,
        spec: computeRAQIV2SpecOverride({ ...chartContext, metric: chart.metric }, chart.overrides),
      })),
    [chartContext],
  );
  const onUpdate = useMemo(
    () =>
      tabs.map(
        ({ chart }) =>
          (update: ChartUpdate) =>
            setChartUpdates((previous) => ({ ...previous, [chart.metric]: update })),
      ),
    [],
  );
  const warningSpecs = useMemo(() => chartSpecs.map(({ spec }) => spec), [chartSpecs]);
  const warnings = useRAQIV2PredefinedWarnings(warningSpecs);
  const active = chartSpecs.find(({ chart }) => chart.metric === activeMetric) ?? chartSpecs[0];
  const slots = useMetricOwnershipWatermarkSlots(active.spec);
  const title = translate(titleKey);
  const kpiType = translate(active.tabLabel);
  const emptyExporter = useMemo(
    () =>
      new TimeSeriesChartExporter(
        kpiType,
        { unit: { display: brandUserSuppliedText('') }, series: [], timestamps: [] },
        translate,
        title,
      ),
    [kpiType, title, translate],
  );

  const tabSpecs = useMemo(
    () =>
      chartSpecs.map(({ chart, tabLabel }) => {
        const update = chartUpdates[chart.metric];
        const total = chart.metric === tabs[0].chart.metric ? earningsTotal : salesTotal;
        const summary =
          !total.isDataLoading && !total.isResponseFailed && !total.isUserForbidden && total.summary
            ? getSummarySpec({
                item: total.summary,
                translate,
                locale,
                summaryValueContext: NumberContext.TabSummary,
              })
            : undefined;
        const state = update?.chartState ?? loadingState;
        return {
          key: chart.metric,
          description: translate(tabLabel),
          summaryValue: summary?.summaryValue ?? noDataSymbol,
          abnormalState: genericChartStateToChartAbnormalState({
            state,
            hasNoData: !state.isDataLoading && update?.exporter.hasEmptyData,
            translate,
            tPendingTranslation,
          }),
        };
      }),
    [chartSpecs, chartUpdates, earningsTotal, salesTotal, locale, tPendingTranslation, translate],
  );

  return (
    <Grid item container direction='column'>
      <Grid item>
        <ChartActionsSlot
          chartConfig={active.chart}
          spec={active.spec}
          kpiType={kpiType}
          exporter={chartUpdates[activeMetric]?.exporter ?? emptyExporter}>
          {({ headerActionItems }) => (
            <TabbedChartsCardContainer
              titleLabel={title}
              titleTooltipLabel={translate(definitionTooltipKey)}
              tabSpecs={tabSpecs}
              activeTabKey={activeMetric}
              onActiveTabChanged={setActiveMetric}
              headerActionItems={headerActionItems}
              footerContent={warnings.length > 0 ? <ChartFooter warnings={warnings} /> : undefined}
              slots={slots}>
              {chartSpecs.map(({ chart, spec }, index) => (
                <div key={chart.metric} hidden={chart.metric !== activeMetric}>
                  <RequestedBenchmarkBannerTargetsGate active={chart.metric === activeMetric}>
                    <GenericRAQIV2SplineChartV2
                      chartConfig={chart}
                      spec={spec}
                      // The generic tabbed wrapper drops summarySpec; pass it directly to the spline.
                      summarySpec={chart.summarySpec}
                      onSelectChartRegion={onSelectChartRegion}
                      onChartDataUpdated={onUpdate[index]}
                      renderWithoutPeripherals
                    />
                  </RequestedBenchmarkBannerTargetsGate>
                </div>
              ))}
            </TabbedChartsCardContainer>
          )}
        </ChartActionsSlot>
      </Grid>
    </Grid>
  );
};

export const ipEarningsTabbedChartConfig = {
  type: AnalyticsComponentType.NonGeneric,
  metrics: tabs.map(({ chart }) => chart.metric),
  renderer: {
    type: 'withChartContext',
    render: (chartContext, onSelectChartRegion) => (
      <IpEarningsTabbedChart
        chartContext={chartContext}
        onSelectChartRegion={onSelectChartRegion}
      />
    ),
  },
} satisfies ArbitraryComponentConfig;
