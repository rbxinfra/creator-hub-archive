import { useMemo } from 'react';
import type {
  FinanceAnalyticsData,
  FinanceAnalyticsDailyPoint,
  FinanceAnalyticsDateRange,
  FinanceAnalyticsGranularity,
  FinanceAnalyticsPeriod,
  FinanceAnalyticsSummary,
} from '../types/financeAnalytics';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_MAX_RANGE_DAYS = 365;

/** Uses the span of the returned days, not the requested range, so a short history stays daily under All Time. */
const getGranularity = (points: FinanceAnalyticsDailyPoint[]): FinanceAnalyticsGranularity => {
  const firstTimestamp = points[0]?.timestamp ?? 0;
  const lastTimestamp = points[points.length - 1]?.timestamp ?? 0;
  const dayCount = Math.round((lastTimestamp - firstTimestamp) / DAY_MS) + 1;
  return dayCount <= DAILY_MAX_RANGE_DAYS ? 'day' : 'week';
};

const getPeriodStart = (timestamp: number, granularity: FinanceAnalyticsGranularity) => {
  if (granularity === 'week') {
    const daysSinceMonday = (new Date(timestamp).getUTCDay() + 6) % 7;
    return timestamp - daysSinceMonday * DAY_MS;
  }
  return timestamp;
};

/** Rolls ascending daily points up into periods; each period's balance is its closing balance. */
const groupIntoPeriods = (
  points: FinanceAnalyticsDailyPoint[],
  granularity: FinanceAnalyticsGranularity,
): FinanceAnalyticsPeriod[] => {
  const periods: FinanceAnalyticsPeriod[] = [];
  for (const point of points) {
    const periodStart = getPeriodStart(point.timestamp, granularity);
    const current = periods[periods.length - 1];
    if (current?.timestamp === periodStart) {
      current.endTimestamp = point.timestamp;
      current.incomingUsd += point.incomingUsd;
      current.outgoingUsd += point.outgoingUsd;
      current.balanceUsd = point.balanceUsd ?? current.balanceUsd;
      current.isEstimated = current.isEstimated || point.isEstimated;
    } else {
      periods.push({
        ...point,
        timestamp: periodStart,
        firstDayTimestamp: point.timestamp,
        endTimestamp: point.timestamp,
      });
    }
  }
  return periods;
};

const summarize = (values: Array<number | null>): FinanceAnalyticsSummary | null => {
  const knownValues = values.filter((value): value is number => value !== null);
  if (knownValues.length === 0) {
    return null;
  }
  return {
    currentUsd: knownValues[knownValues.length - 1] ?? 0,
    minimumUsd: Math.min(...knownValues),
    maximumUsd: Math.max(...knownValues),
    averageUsd: knownValues.reduce((total, value) => total + value, 0) / knownValues.length,
  };
};

export const selectFinanceAnalyticsData = (
  points: FinanceAnalyticsDailyPoint[],
  range: FinanceAnalyticsDateRange,
): FinanceAnalyticsData | null => {
  const selectedPoints = points.filter(
    ({ timestamp }) =>
      timestamp >= range.startDate.getTime() && timestamp <= range.endDate.getTime(),
  );
  if (selectedPoints.length === 0) {
    return null;
  }

  const totalIncomingUsd = selectedPoints.reduce(
    (total, { incomingUsd }) => total + incomingUsd,
    0,
  );
  const totalOutgoingUsd = selectedPoints.reduce(
    (total, { outgoingUsd }) => total + outgoingUsd,
    0,
  );

  const granularity = getGranularity(selectedPoints);

  return {
    points: selectedPoints,
    granularity,
    periods: groupIntoPeriods(selectedPoints, granularity),
    snapshot: {
      totalIncomingUsd,
      totalOutgoingUsd,
      netIncomeUsd: totalIncomingUsd - totalOutgoingUsd,
    },
    balanceSummary: summarize(selectedPoints.map(({ balanceUsd }) => balanceUsd)),
  };
};

const NO_POINTS: FinanceAnalyticsDailyPoint[] = [];

/**
 * Returns no data until the wallet analytics metrics can be queried; replace `NO_POINTS` with the
 * query result. `range.endDate` is the inclusive start (00:00 UTC) of the last selected day, while
 * the finance analytics queries take an exclusive end, so send `endDate + 1 day` as the query end
 * or the last day (today) will be dropped. Weekly periods are rolled up here because the
 * ClickHouse-backed wallet metrics only serve daily data.
 */
const useFinanceAnalyticsData = (range: FinanceAnalyticsDateRange) => {
  const data = useMemo(() => selectFinanceAnalyticsData(NO_POINTS, range), [range]);

  return {
    data,
    isLoading: false,
    isError: false,
    error: null,
  } as const;
};

export default useFinanceAnalyticsData;
