import type { FC } from 'react';
import { useMemo } from 'react';
import type {
  NonCategoricalSingleColumnSeries,
  SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import {
  ChartColor,
  ChartStyleMode,
  ColumnChart,
  SeriesDataTypes,
  SingleChartCardContainer,
} from '@rbx/analytics-ui';
import type { Locale } from '@rbx/intl';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useFinanceAnalyticsChartFormatters, {
  makeFinanceAnalyticsEstimatedZones,
  makeFinanceAnalyticsSnapshotSummarySpecs,
  useFinanceAnalyticsSnapshotLabels,
  useFinanceAnalyticsZoneLegendItemFormatter,
} from '../../hooks/useFinanceAnalyticsChartFormatters';
import type { FinanceAnalyticsData } from '../../types/financeAnalytics';

const CHART_HEIGHT_PX = 240;
const OUTGOING_SERIES_ID = 'outgoing';

type IncomingOutgoingChartProps = {
  data: FinanceAnalyticsData | null;
  abnormalState: SingleChartCardContainerProps['abnormalState'];
  formatCurrency: (value: number) => string;
  locale: Locale;
  /** Shows the incoming, outgoing, and net income totals inside the chart card. */
  showSummary?: boolean;
};

const IncomingOutgoingChart: FC<IncomingOutgoingChartProps> = ({
  data,
  abnormalState,
  formatCurrency,
  locale,
  showSummary = true,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  const snapshotLabels = useFinanceAnalyticsSnapshotLabels();
  const { tooltipFormatters, xAxisFormatter, xAxisType, yAxisConfig } =
    useFinanceAnalyticsChartFormatters(locale, formatCurrency, data?.periods, data?.granularity);
  const zoneLegendItemFormatter = useFinanceAnalyticsZoneLegendItemFormatter();
  const cashFlowYAxisConfig = useMemo(() => ({ ...yAxisConfig, centerZero: true }), [yAxisConfig]);
  const cashFlowTooltipFormatters = useMemo(
    () => ({
      ...tooltipFormatters,
      formatSeriesValueForPoint: ({ y, seriesId }: { y: number; seriesId?: string }) =>
        formatCurrency(seriesId === OUTGOING_SERIES_ID ? Math.abs(y) : y),
    }),
    [formatCurrency, tooltipFormatters],
  );
  const incomingLabel = translate('Label.Incoming');
  const outgoingLabel = translate('Label.Outgoing');
  const chartData = useMemo<{
    series: Array<NonCategoricalSingleColumnSeries<number, number>>;
  }>(() => {
    const zones = makeFinanceAnalyticsEstimatedZones(data?.periods);
    return {
      series: [
        {
          id: 'incoming',
          name: incomingLabel,
          dataPoints:
            data?.periods.map(({ timestamp, incomingUsd }) => [timestamp, incomingUsd]) ?? [],
          type: SeriesDataTypes.Normal,
          color: ChartColor.Green,
          zones,
        },
        {
          id: OUTGOING_SERIES_ID,
          name: outgoingLabel,
          dataPoints:
            data?.periods.map(({ timestamp, outgoingUsd }) => [timestamp, -outgoingUsd]) ?? [],
          type: SeriesDataTypes.Normal,
          color: ChartColor.Red,
          zones,
        },
        {
          id: 'net-income',
          name: snapshotLabels.netIncomeUsd,
          dataPoints:
            data?.periods.map(({ timestamp, incomingUsd, outgoingUsd }) => [
              timestamp,
              incomingUsd - outgoingUsd,
            ]) ?? [],
          type: SeriesDataTypes.Total,
          zones,
        },
      ],
    };
  }, [data?.periods, incomingLabel, outgoingLabel, snapshotLabels.netIncomeUsd]);
  const chartSummarySpecs = useMemo(
    () => makeFinanceAnalyticsSnapshotSummarySpecs(data?.snapshot, snapshotLabels, formatCurrency),
    [data?.snapshot, formatCurrency, snapshotLabels],
  );

  return (
    <SingleChartCardContainer
      titleLabel={translate('Heading.IncomingOutgoingOverTime')}
      chartSummarySpecs={showSummary ? chartSummarySpecs : []}
      abnormalState={abnormalState}>
      <ColumnChart
        data={chartData}
        tooltipFormatters={cashFlowTooltipFormatters}
        xAxisFormatter={xAxisFormatter}
        xAxisType={xAxisType}
        yAxisConfig={cashFlowYAxisConfig}
        zoneLegendItemFormatter={zoneLegendItemFormatter}
        stacking
        legendAlign='left'
        chartStyleMode={ChartStyleMode.Normal}
        height={CHART_HEIGHT_PX}
      />
    </SingleChartCardContainer>
  );
};

export default IncomingOutgoingChart;
