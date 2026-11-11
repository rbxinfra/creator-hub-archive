import type { FC } from 'react';
import { useMemo } from 'react';
import type {
  SingleChartCardContainerProps,
  SingleLineSeries,
  YAxisConfig,
} from '@rbx/analytics-ui';
import {
  ChartColor,
  ChartStyleMode,
  LineChart,
  SeriesDataTypes,
  SingleChartCardContainer,
} from '@rbx/analytics-ui';
import type { Locale } from '@rbx/intl';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useFinanceAnalyticsChartFormatters, {
  makeFinanceAnalyticsEstimatedZones,
  makeFinanceAnalyticsSummarySpecs,
  useFinanceAnalyticsSummaryLabels,
  useFinanceAnalyticsZoneLegendItemFormatter,
} from '../../hooks/useFinanceAnalyticsChartFormatters';
import type { FinanceAnalyticsData } from '../../types/financeAnalytics';

const CHART_HEIGHT_PX = 240;

type BalanceOverTimeChartProps = {
  data: FinanceAnalyticsData | null;
  abnormalState: SingleChartCardContainerProps['abnormalState'];
  formatCurrency: (value: number) => string;
  locale: Locale;
  includesToday: boolean;
};

const BalanceOverTimeChart: FC<BalanceOverTimeChartProps> = ({
  data,
  abnormalState,
  formatCurrency,
  locale,
  includesToday,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  const summaryLabels = useFinanceAnalyticsSummaryLabels();
  const { tooltipFormatters, xAxisFormatter, xAxisType, yAxisConfig } =
    useFinanceAnalyticsChartFormatters(locale, formatCurrency, data?.periods, data?.granularity);
  const zoneLegendItemFormatter = useFinanceAnalyticsZoneLegendItemFormatter();
  const seriesName = translate('Label.ClosingBalance');
  const lastBalanceLabel = translate(
    includesToday ? 'Summary.CurrentBalance' : 'Summary.EndingBalance',
  );
  const chartData = useMemo<{ series: Array<SingleLineSeries<number, number>> }>(
    () => ({
      series: [
        {
          id: 'balance',
          name: seriesName,
          dataPoints:
            data?.periods.map(({ timestamp, balanceUsd }) => [timestamp, balanceUsd]) ?? [],
          type: SeriesDataTypes.Normal,
          color: ChartColor.Blue,
          zones: makeFinanceAnalyticsEstimatedZones(data?.periods),
          showInLegend: false,
        },
      ],
    }),
    [data?.periods, seriesName],
  );
  const chartSummarySpecs = useMemo(
    () =>
      makeFinanceAnalyticsSummarySpecs(
        data?.balanceSummary,
        { ...summaryLabels, current: lastBalanceLabel },
        formatCurrency,
      ),
    [lastBalanceLabel, data?.balanceSummary, formatCurrency, summaryLabels],
  );
  const yAxisConfigs = useMemo<YAxisConfig[]>(() => [yAxisConfig], [yAxisConfig]);

  return (
    // `SingleChartCardContainer` has no title gap prop; its title is the card's only `h6`.
    <div className='[&_h6]:gap-small'>
      <SingleChartCardContainer
        titleLabel={translate('Heading.BalanceOverTime')}
        titleTooltipLabel={translate('Description.BalanceOverTime')}
        chartSummarySpecs={chartSummarySpecs}
        abnormalState={abnormalState}>
        <LineChart
          data={chartData}
          tooltipFormatters={tooltipFormatters}
          xAxisFormatter={xAxisFormatter}
          xAxisType={xAxisType}
          yAxisConfigs={yAxisConfigs}
          zoneLegendItemFormatter={zoneLegendItemFormatter}
          legendAlign='left'
          chartStyleMode={ChartStyleMode.Normal}
          height={CHART_HEIGHT_PX}
        />
      </SingleChartCardContainer>
    </div>
  );
};

export default BalanceOverTimeChart;
