import { useMemo } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { useAuthentication } from '@modules/authentication/providers';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { RAQIV2QueryResult } from '@modules/clients/analytics';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import type {
  FinanceAnalyticsData,
  FinanceAnalyticsDailyPoint,
  FinanceAnalyticsDateRange,
  FinanceAnalyticsGranularity,
  FinanceAnalyticsPeriod,
  FinanceAnalyticsSummary,
} from '../types/financeAnalytics';
import { mapFinanceAnalyticsResponses } from '../utils/mapFinanceAnalyticsResponses';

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

const hasDataPoints = (response: RAQIV2QueryResult | null) =>
  (response?.values?.[0]?.dataPoints?.length ?? 0) > 0;

/** `useRAQIV2Request` keeps the previous response when a request fails, so drop it. */
const getCurrentResponse = ({
  data,
  isResponseFailed,
}: ReturnType<typeof useRAQIV2Request>): RAQIV2QueryResult | null =>
  isResponseFailed ? null : (data?.response ?? null);

export type FinanceAnalyticsRequestState = {
  isLoading: boolean;
  isError: boolean;
  isForbidden: boolean;
};

/** A disabled `useApiRequest` never settles, so it reports loading forever. */
const SKIPPED_REQUEST_STATE: FinanceAnalyticsRequestState = {
  isLoading: false,
  isError: false,
  isForbidden: false,
};

/** Each chart reports only its own requests so one failed metric doesn't take down both charts. */
const getRequestState = (
  requests: Array<ReturnType<typeof useRAQIV2Request>>,
): FinanceAnalyticsRequestState => ({
  isLoading: requests.some(({ isDataLoading }) => isDataLoading),
  isError: requests.some(
    ({ isResponseFailed, isUserForbidden }) => isResponseFailed || isUserForbidden,
  ),
  isForbidden: requests.some(({ isUserForbidden }) => isUserForbidden),
});

const useWalletMetricRequest = (
  metric: RAQIV2Metric,
  baseRequest: Omit<RAQIV2UIQueryRequest, 'metric'>,
  enabled = true,
) => {
  const request = useMemo(() => ({ ...baseRequest, metric }), [baseRequest, metric]);
  return useRAQIV2Request(request, undefined, false, enabled && baseRequest.resource.id !== 0);
};

/**
 * `range.endDate` is the inclusive start (00:00 UTC) of the last selected day, while the wallet
 * metrics take an exclusive end, so the query ends at `endDate + 1 day` to include the last day
 * (today). Weekly periods are rolled up here because the ClickHouse-backed wallet metrics only
 * serve daily data.
 */
const useFinanceAnalyticsData = (
  range: FinanceAnalyticsDateRange,
  { startAtFirstData = false, includeBalance = true } = {},
) => {
  const { user } = useAuthentication();
  const groupId = useCurrentGroup()?.id;
  const baseRequest = useMemo(
    () => ({
      resource:
        groupId !== undefined
          ? { id: groupId, type: ChartResourceType.Group }
          : { id: user?.id ?? 0, type: ChartResourceType.User },
      granularity: RAQIV2MetricGranularity.OneDay,
      timeSpec: {
        rangeType: RAQIV2DateRangeType.Custom,
        startTime: range.startDate,
        endTime: new Date(range.endDate.getTime() + DAY_MS),
      },
    }),
    [groupId, user?.id, range],
  );
  const balance = useWalletMetricRequest(
    RAQIV2Metric.CreatorWalletClosingBalanceUsd,
    baseRequest,
    includeBalance,
  );
  const incoming = useWalletMetricRequest(RAQIV2Metric.CreatorWalletIncomingUsd, baseRequest);
  const outgoing = useWalletMetricRequest(RAQIV2Metric.CreatorWalletOutgoingUsd, baseRequest);

  const balanceResponse = includeBalance ? getCurrentResponse(balance) : null;
  const incomingResponse = getCurrentResponse(incoming);
  const outgoingResponse = getCurrentResponse(outgoing);
  const data = useMemo(() => {
    const responses = {
      balance: balanceResponse,
      incoming: incomingResponse,
      outgoing: outgoingResponse,
    };
    if (!Object.values(responses).some(hasDataPoints)) {
      return null;
    }
    return selectFinanceAnalyticsData(
      // oxlint-disable-next-line react/purity -- the estimated day must follow the focus refresh, which moves the range to the new UTC day
      mapFinanceAnalyticsResponses(responses, range, new Date(), startAtFirstData),
      range,
    );
  }, [balanceResponse, incomingResponse, outgoingResponse, range, startAtFirstData]);

  return {
    data,
    balanceState: includeBalance ? getRequestState([balance]) : SKIPPED_REQUEST_STATE,
    cashFlowState: getRequestState([incoming, outgoing]),
  } as const;
};

export default useFinanceAnalyticsData;
