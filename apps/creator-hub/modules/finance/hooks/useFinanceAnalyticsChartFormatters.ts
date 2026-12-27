import { useCallback, useMemo } from 'react';
import {
  ChartAbnormalStatus,
  SeriesDataTypes,
  XAxisGranularity,
  type ColumnChartZones,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import type { Locale } from '@rbx/intl';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type {
  FinanceAnalyticsDailyPoint,
  FinanceAnalyticsGranularity,
  FinanceAnalyticsPeriod,
  FinanceAnalyticsSnapshot,
  FinanceAnalyticsSummary,
} from '../types/financeAnalytics';
import type { FinanceAnalyticsRequestState } from './useFinanceAnalyticsData';

export const useChartAbnormalState = (
  { isLoading, isError, isForbidden }: FinanceAnalyticsRequestState,
  hasData: boolean,
) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  return useMemo(() => {
    if (isLoading) {
      return { status: ChartAbnormalStatus.Loading };
    }
    if (isForbidden) {
      return {
        status: ChartAbnormalStatus.NoAccess,
        description: translate('Message.NoAccess'),
        secondaryDescription: translate('Message.NoAccessSecondary'),
      };
    }
    if (isError) {
      return {
        status: ChartAbnormalStatus.Error,
        description: translate('Message.RequestFailed'),
        secondaryDescription: translate('Message.RequestFailedSecondary'),
      };
    }
    return hasData
      ? undefined
      : {
          status: ChartAbnormalStatus.NoData,
          description: translate('Message.NoDataForSelectedPeriod'),
        };
  }, [isLoading, isError, isForbidden, hasData, translate]);
};

export const useFinanceAnalyticsCurrencyFormatter = (locale: Locale) => {
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  return useCallback((value: number) => currencyFormatter.format(value), [currencyFormatter]);
};

export const makeFinanceAnalyticsSummarySpecs = (
  summary: FinanceAnalyticsSummary | null | undefined,
  labels: {
    current: string;
    minimum: string;
    maximum: string;
    average: string;
  },
  formatCurrency: (value: number) => string,
): SingleChartCardContainerProps['chartSummarySpecs'] => [
  {
    key: 'current',
    description: labels.current,
    summaryValue: summary ? formatCurrency(summary.currentUsd) : '—',
  },
  {
    key: 'minimum',
    description: labels.minimum,
    summaryValue: summary ? formatCurrency(summary.minimumUsd) : '—',
  },
  {
    key: 'maximum',
    description: labels.maximum,
    summaryValue: summary ? formatCurrency(summary.maximumUsd) : '—',
  },
  {
    key: 'average',
    description: labels.average,
    summaryValue: summary ? formatCurrency(summary.averageUsd) : '—',
  },
];

const FINANCE_ANALYTICS_SNAPSHOT_KEYS = [
  'totalIncomingUsd',
  'totalOutgoingUsd',
  'netIncomeUsd',
] as const satisfies ReadonlyArray<keyof FinanceAnalyticsSnapshot>;

export const makeFinanceAnalyticsSnapshotSummarySpecs = (
  snapshot: FinanceAnalyticsSnapshot | undefined,
  labels: Record<keyof FinanceAnalyticsSnapshot, string>,
  formatCurrency: (value: number) => string,
): SingleChartCardContainerProps['chartSummarySpecs'] =>
  FINANCE_ANALYTICS_SNAPSHOT_KEYS.map((key) => ({
    key,
    description: labels[key],
    summaryValue: snapshot ? formatCurrency(snapshot[key]) : '—',
  }));

export const makeFinanceAnalyticsEstimatedZones = (
  points: FinanceAnalyticsDailyPoint[] | undefined,
): ColumnChartZones | undefined => {
  // `LineChart` extends each zone back to the previous point, so this dashes the segment into it.
  // `ColumnChart` styles the columns and total line in the zone as projected.
  const estimated = points?.find(({ isEstimated }) => isEstimated);
  return estimated && [{ start: estimated.timestamp, end: null, type: SeriesDataTypes.Projection }];
};

/** Labels the estimated zone's legend items as "Validated" and "Unvalidated". */
export const useFinanceAnalyticsZoneLegendItemFormatter = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return useCallback(
    (type: SeriesDataTypes) => {
      if (type === SeriesDataTypes.Normal) {
        return tPendingTranslation(
          'Validated',
          'Legend label for wallet analytics values that are final',
          translationKey('Label.WalletValidated', TranslationNamespace.Wallet),
        );
      }
      return type === SeriesDataTypes.Projection
        ? tPendingTranslation(
            'Unvalidated',
            'Legend label for wallet analytics values that are still estimates',
            translationKey('Label.WalletUnvalidated', TranslationNamespace.Wallet),
          )
        : '';
    },
    [tPendingTranslation],
  );
};

export const useFinanceAnalyticsSummaryLabels = () => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);

  return useMemo(
    () => ({
      minimum: translate('Summary.Minimum'),
      maximum: translate('Summary.Maximum'),
      average: translate('Summary.Average'),
    }),
    [translate],
  );
};

export const useFinanceAnalyticsSnapshotLabels = () => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);

  return useMemo<Record<keyof FinanceAnalyticsSnapshot, string>>(
    () => ({
      totalIncomingUsd: translate('Summary.TotalIncoming'),
      totalOutgoingUsd: translate('Summary.TotalOutgoing'),
      netIncomeUsd: translate('Label.NetEarnings'),
    }),
    [translate],
  );
};

const useFinanceAnalyticsChartFormatters = (
  locale: Locale,
  formatCurrency: (value: number) => string,
  periods: FinanceAnalyticsPeriod[] | undefined,
  granularity: FinanceAnalyticsGranularity = 'day',
) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);

  return useMemo(() => {
    const estimatedTimestamp = periods?.find(({ isEstimated }) => isEstimated)?.timestamp;
    const coveredDaysByPeriodStart = new Map(
      periods?.map(({ timestamp, firstDayTimestamp, endTimestamp }) => [
        timestamp,
        { firstDayTimestamp, endTimestamp },
      ]),
    );
    const axisDateFormatter = new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    const tooltipDateFormatter = new Intl.DateTimeFormat(locale, {
      dateStyle: 'short',
      timeZone: 'UTC',
    });
    const axisCurrencyFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    });
    const formatDate = (value: string | number): string =>
      axisDateFormatter.format(new Date(value));
    const formatPeriod = (start: number): string => {
      const coveredDays = coveredDaysByPeriodStart.get(start);
      return granularity === 'week'
        ? tooltipDateFormatter.formatRange(
            coveredDays?.firstDayTimestamp ?? start,
            coveredDays?.endTimestamp ?? start,
          )
        : tooltipDateFormatter.format(start);
    };
    const formatTooltipDate = (value: string | number): string => {
      const date = translate('Date.ShortDateUtc', { date: formatPeriod(Number(value)) });
      if (Number(value) !== estimatedTimestamp) {
        return date;
      }
      return translate(
        granularity === 'week' ? 'Label.EstimatedTooltipWeek' : 'Label.EstimatedTooltipDate',
        { date },
      );
    };

    return {
      tooltipFormatters: {
        formatXForPoint: formatTooltipDate,
        formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
        formatSeriesValueForPoint: ({ y }: { y: number }) => formatCurrency(y),
      },
      xAxisFormatter: ({ value }: { value: string | number }) => formatDate(value),
      xAxisType: {
        type: 'datetime' as const,
        granularity: XAxisGranularity.Day,
      },
      yAxisConfig: {
        yAxisFormatter: ({ value }: { value: string | number }) =>
          axisCurrencyFormatter.format(typeof value === 'number' ? value : Number(value)),
      },
    };
  }, [formatCurrency, granularity, locale, periods, translate]);
};

export default useFinanceAnalyticsChartFormatters;
