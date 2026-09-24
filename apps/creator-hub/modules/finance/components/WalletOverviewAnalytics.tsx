'use client';

import { type FunctionComponent, useCallback, useMemo } from 'react';
import {
  ChartColor,
  ChartStyleMode,
  ColumnChart,
  SeriesDataTypes,
  XAxisGranularity,
  type AxisType,
  type NonCategoricalSingleColumnSeries,
} from '@rbx/analytics-ui';
import { Card } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { MaturedOverviewMock } from '../types/maturedOverview';
import OverviewSectionHeading from './OverviewSectionHeading';

const CHART_HEIGHT_PX = 280;
const CHART_X_AXIS_TYPE = {
  type: 'datetime',
  granularity: XAxisGranularity.Day,
} satisfies AxisType;

const toChartTimestamp = (date: string) => new Date(`${date}T00:00:00Z`).getTime();

export const buildWalletChartSeries = (
  chart: MaturedOverviewMock['chart'],
  labels: { incoming: string; outgoing: string; netIncome: string },
): Array<NonCategoricalSingleColumnSeries<number, number>> => [
  {
    name: labels.incoming,
    dataPoints: chart.dates.map((date, index): [number, number] => [
      toChartTimestamp(date),
      chart.incomeByDay[index] ?? 0,
    ]),
    type: SeriesDataTypes.Normal,
    color: ChartColor.Green,
  },
  {
    name: labels.outgoing,
    dataPoints: chart.dates.map((date, index): [number, number] => [
      toChartTimestamp(date),
      -(chart.expensesByDay[index] ?? 0),
    ]),
    type: SeriesDataTypes.Normal,
    color: ChartColor.Red,
  },
  {
    name: labels.netIncome,
    dataPoints: chart.dates.map((date, index): [number, number] => [
      toChartTimestamp(date),
      (chart.incomeByDay[index] ?? 0) - (chart.expensesByDay[index] ?? 0),
    ]),
    // No explicit color: analytics-ui themes Total lines (white in dark mode, dark in light mode).
    type: SeriesDataTypes.Total,
  },
];

type WalletOverviewAnalyticsProps = {
  data: MaturedOverviewMock;
};

const WalletOverviewAnalytics: FunctionComponent<WalletOverviewAnalyticsProps> = ({ data }) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }),
    [resolvedLocale],
  );
  const chartAxisCurrencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }),
    [resolvedLocale],
  );
  const chartDateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(resolvedLocale, {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
    [resolvedLocale],
  );
  const metricEntries = useMemo(
    () => [
      {
        ...data.metrics.totalIncome,
        label: tPendingTranslation(
          'Total incoming',
          'Label for a summary of incoming wallet funds',
          translationKey('Label.TotalIncoming', TranslationNamespace.Wallet),
        ),
      },
      {
        ...data.metrics.totalExpenses,
        label: tPendingTranslation(
          'Total outgoing',
          'Total outgoing wallet transaction amount',
          translationKey('Summary.TotalOutgoing', TranslationNamespace.Wallet),
        ),
      },
      {
        ...data.metrics.totalNetIncome,
        label: tPendingTranslation(
          'Total net income',
          'Summary label for total net income',
          translationKey('Label.TotalNetIncome', TranslationNamespace.Wallet),
        ),
      },
    ],
    [data.metrics, tPendingTranslation],
  );
  const incomingLabel = tPendingTranslation(
    'Incoming',
    'Legend label for incoming funds in the finance overview chart',
    translationKey('Label.Incoming', TranslationNamespace.Wallet),
  );
  const outgoingLabel = tPendingTranslation(
    'Outgoing',
    'Legend label for outgoing funds in the finance overview chart',
    translationKey('Label.Outgoing', TranslationNamespace.Wallet),
  );
  const netIncomeLabel = tPendingTranslation(
    'Net income',
    'Legend label for net income in the finance overview chart',
    translationKey('Label.NetIncome', TranslationNamespace.Wallet),
  );
  const formatChartDate = useCallback(
    (value: string | number) => chartDateFormatter.format(new Date(Number(value))),
    [chartDateFormatter],
  );
  const chartXAxisFormatter = useCallback(
    ({ value }: { value: string | number }) => formatChartDate(value),
    [formatChartDate],
  );
  const chartData = useMemo<{ series: Array<NonCategoricalSingleColumnSeries<number, number>> }>(
    () => ({
      series: buildWalletChartSeries(data.chart, {
        incoming: incomingLabel,
        outgoing: outgoingLabel,
        netIncome: netIncomeLabel,
      }),
    }),
    [data.chart, incomingLabel, netIncomeLabel, outgoingLabel],
  );
  const chartTooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
      formatSeriesValueForPoint: ({ y }: { y: number }) => currencyFormatter.format(y),
      formatXForPoint: formatChartDate,
    }),
    [currencyFormatter, formatChartDate],
  );
  const chartYAxisConfig = useMemo(
    () => ({
      yAxisFormatter: ({ value }: { value: string | number }) =>
        chartAxisCurrencyFormatter.format(Number(value)),
    }),
    [chartAxisCurrencyFormatter],
  );

  return (
    <div className='flex width-full flex-col gap-xxlarge'>
      <OverviewSectionHeading
        href='/dashboard/analytics'
        title={tPendingTranslation(
          'Analytics in last 7 days',
          'Heading for recent Roblox Wallet analytics.',
          translationKey('Heading.WalletAnalytics', TranslationNamespace.Wallet),
        )}
      />

      <div className='flex width-full gap-large scroll-x'>
        {metricEntries.map((metric) => (
          <Card
            key={metric.label}
            variant='Standard'
            density='Default'
            className='!width-[351px] shrink-0 !no-clip !radius-medium !bg-surface-0 !stroke-thin !stroke-emphasis'>
            <div className='flex flex-col gap-small'>
              <span className='text-title-medium content-muted'>{metric.label}</span>
              <span className='text-heading-small content-emphasis'>
                {currencyFormatter.format(metric.valueUsd)}
              </span>
            </div>
          </Card>
        ))}
      </div>

      <Card
        variant='Standard'
        className='!radius-medium !bg-surface-0 !stroke-thin !stroke-emphasis [&>div>div]:!padding-xxlarge'>
        <div className='flex width-full flex-col gap-large'>
          <h2 className='margin-none text-title-medium content-emphasis'>
            {tPendingTranslation(
              'Incoming/outgoing over time',
              'Title for the chart showing daily incoming and outgoing Roblox Wallet funds and net income.',
              translationKey('Heading.IncomingOutgoingOverTime', TranslationNamespace.Wallet),
            )}
          </h2>
          <ColumnChart
            data={chartData}
            chartStyleMode={ChartStyleMode.Normal}
            height={CHART_HEIGHT_PX}
            xAxisType={CHART_X_AXIS_TYPE}
            xAxisFormatter={chartXAxisFormatter}
            yAxisConfig={chartYAxisConfig}
            tooltipFormatters={chartTooltipFormatters}
          />
        </div>
      </Card>
    </div>
  );
};

export default withTranslation(WalletOverviewAnalytics, [TranslationNamespace.Wallet]);
