import {
  RAQIV2Metric,
  RAQIV2MetricToSupportedDimensions,
  RAQIV2MetricToSupportedGranularities,
  type TRAQIV2APIMetric,
} from '@rbx/creator-hub-analytics-config';
import type {
  AnalyticsQueryGatewayAPIQueryRequest,
  AnalyticsQueryGatewayAPIQueryResult,
} from '@modules/clients/analytics/analyticsQueryGateway';

type MetricValue = NonNullable<AnalyticsQueryGatewayAPIQueryResult['values']>[number];
type DataPoint = NonNullable<MetricValue['dataPoints']>[number];

// Full Experience earnings and partial-license (Collaboration and Marketplace) earnings are
// separate metrics backed by separate Druid datasources.
const partialMetricByFullMetric: Partial<Record<TRAQIV2APIMetric, RAQIV2Metric>> = {
  [RAQIV2Metric.IphEarningsRobux]: RAQIV2Metric.IphEarningsRobuxPartial,
  [RAQIV2Metric.IphTransactionCount]: RAQIV2Metric.IphTransactionCountPartial,
};

/**
 * Returns the partial-license request to add to a Full Experience IPH request, or null when the
 * request is not for an IPH metric or the partial metric cannot honor its breakdown, filters, or
 * granularity. Dropping an unsupported dimension (e.g. EarningsType) would misattribute partial
 * earnings, so those requests stay Full Experience only.
 */
export const getPartialLicenseRequest = (
  request: AnalyticsQueryGatewayAPIQueryRequest,
): AnalyticsQueryGatewayAPIQueryRequest | null => {
  const partialMetric = partialMetricByFullMetric[request.metric];
  if (!partialMetric) {
    return null;
  }
  const supportedDimensions = RAQIV2MetricToSupportedDimensions[partialMetric];
  const requestedDimensions = [
    ...(request.breakdown ?? []),
    ...(request.filter ?? []).map(({ dimension }) => dimension),
  ];
  if (!requestedDimensions.every((dimension) => supportedDimensions.includes(dimension))) {
    return null;
  }
  if (!RAQIV2MetricToSupportedGranularities[partialMetric].includes(request.granularity)) {
    return null;
  }
  return { ...request, metric: partialMetric };
};

const getBreakdownKey = ({ breakdownValue }: MetricValue) =>
  JSON.stringify(
    (breakdownValue ?? [])
      .map(({ dimension, value }) => [dimension, value])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );

const getTimeKey = ({ time }: DataPoint) => (time ? new Date(time).getTime() : Number.NaN);

const sumValues = (a: number | undefined, b: number | undefined) =>
  a === undefined && b === undefined ? undefined : (a ?? 0) + (b ?? 0);

const mergeDataPoints = (full: DataPoint[], partial: DataPoint[]): DataPoint[] => {
  const merged = new Map<number, DataPoint>();
  full.forEach((point) => merged.set(getTimeKey(point), point));
  partial.forEach((point) => {
    const key = getTimeKey(point);
    const existing = merged.get(key);
    merged.set(
      key,
      existing ? { ...existing, value: sumValues(existing.value, point.value) } : point,
    );
  });
  return [...merged.entries()].sort(([a], [b]) => a - b).map(([, point]) => point);
};

/**
 * Sums a partial-license query result into the matching Full Experience result, matching series
 * on breakdown values and points on time. A series or point present in only one result is kept
 * as-is, so the missing side counts as 0. ACE `Add` cannot be used because it inner-joins its
 * inputs, which would drop Full Experience history that predates partial-license data.
 */
export const mergePartialLicenseResult = (
  full: AnalyticsQueryGatewayAPIQueryResult,
  partial: AnalyticsQueryGatewayAPIQueryResult,
): AnalyticsQueryGatewayAPIQueryResult => {
  const values = new Map<string, MetricValue>();
  (full.values ?? []).forEach((value) => values.set(getBreakdownKey(value), value));
  (partial.values ?? []).forEach((value) => {
    const key = getBreakdownKey(value);
    const existing = values.get(key);
    values.set(
      key,
      existing
        ? {
            ...existing,
            dataPoints: mergeDataPoints(existing.dataPoints ?? [], value.dataPoints ?? []),
          }
        : value,
    );
  });
  return { ...full, values: [...values.values()] };
};
