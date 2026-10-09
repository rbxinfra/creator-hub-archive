import type { RAQIV2QueryResult } from '@modules/clients/analytics';
import type {
  FinanceAnalyticsDailyPoint,
  FinanceAnalyticsDateRange,
} from '../types/financeAnalytics';

const DAY_MS = 24 * 60 * 60 * 1000;

export type FinanceAnalyticsResponses = {
  balance: RAQIV2QueryResult | null;
  incoming: RAQIV2QueryResult | null;
  outgoing: RAQIV2QueryResult | null;
};

const toUtcDay = (timestamp: number): number => Math.floor(timestamp / DAY_MS) * DAY_MS;

// Wallet metrics have no breakdowns, so each response holds a single series.
const getValuesByDay = (response: RAQIV2QueryResult | null): Map<number, number> =>
  new Map(
    (response?.values?.[0]?.dataPoints ?? []).flatMap(({ time, value }) => {
      const timestamp = time === undefined ? NaN : Date.parse(time);
      return value === undefined || Number.isNaN(timestamp)
        ? []
        : [[toUtcDay(timestamp), value] as const];
    }),
  );

/**
 * Builds one point per UTC day in the inclusive range. Days without an incoming or outgoing value
 * are zero; days without a balance are null because the holder had no balance yet. With
 * `startAtFirstData`, points begin at the first day any metric returned so a short history isn't
 * padded out to the whole range.
 */
export const mapFinanceAnalyticsResponses = (
  { balance, incoming, outgoing }: FinanceAnalyticsResponses,
  range: FinanceAnalyticsDateRange,
  asOfDate: Date,
  startAtFirstData = false,
): FinanceAnalyticsDailyPoint[] => {
  const balanceByDay = getValuesByDay(balance);
  const incomingByDay = getValuesByDay(incoming);
  const outgoingByDay = getValuesByDay(outgoing);
  const rangeStartDay = toUtcDay(range.startDate.getTime());
  const returnedDays = [balanceByDay, incomingByDay, outgoingByDay].flatMap((byDay) => [
    ...byDay.keys(),
  ]);
  const firstDay =
    startAtFirstData && returnedDays.length > 0
      ? Math.max(rangeStartDay, Math.min(...returnedDays))
      : rangeStartDay;
  const dayCount = (toUtcDay(range.endDate.getTime()) - firstDay) / DAY_MS + 1;
  const estimatedDay = toUtcDay(asOfDate.getTime());

  return Array.from({ length: Math.max(dayCount, 0) }, (_, index) => {
    const timestamp = firstDay + index * DAY_MS;
    return {
      timestamp,
      balanceUsd: balanceByDay.get(timestamp) ?? null,
      incomingUsd: incomingByDay.get(timestamp) ?? 0,
      outgoingUsd: outgoingByDay.get(timestamp) ?? 0,
      isEstimated: timestamp === estimatedDay,
    };
  });
};
