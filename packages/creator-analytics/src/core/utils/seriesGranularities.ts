import { AnalyticsGranularity } from '../types/protocol';
import { DAY_MS, HALF_HOUR_MS, HOUR_MS, MINUTE_MS, WEEK_MS } from './time';

const DAYS_PER_MONTH_ESTIMATE = 30;
const DAYS_PER_YEAR = 365;
const TWO_DAYS = 2;

const MONTH_ESTIMATE_MS = DAYS_PER_MONTH_ESTIMATE * DAY_MS;
const YEAR_MS = DAYS_PER_YEAR * DAY_MS;

const MIN_VISIBLE_POINTS = 1;
// 1,500 accommodates a full Last1Day of minutely data (1,440 points), including
// pages that explicitly allow that combination. Lower caps promote it to half-hour.
const MAX_VISIBLE_POINTS = 1500;

export const UI_INTERVAL_GRANULARITIES = [
  AnalyticsGranularity.OneMonth,
  AnalyticsGranularity.OneWeek,
  AnalyticsGranularity.OneDay,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneMinute,
] as const;

export type CoreUIIntervalGranularity = (typeof UI_INTERVAL_GRANULARITIES)[number];

export const UI_GRANULARITIES = [...UI_INTERVAL_GRANULARITIES, AnalyticsGranularity.None] as const;

const GRANULARITY_TO_MILLIS_FOR_DATA_POINT_ESTIMATE: Record<CoreUIIntervalGranularity, number> = {
  [AnalyticsGranularity.OneMonth]: MONTH_ESTIMATE_MS,
  [AnalyticsGranularity.OneWeek]: WEEK_MS,
  [AnalyticsGranularity.OneDay]: DAY_MS,
  [AnalyticsGranularity.OneHour]: HOUR_MS,
  [AnalyticsGranularity.HalfHour]: HALF_HOUR_MS,
  [AnalyticsGranularity.OneMinute]: MINUTE_MS,
};

const getDurationMillis = ({ startDate, endDate }: { startDate: Date; endDate: Date }): number =>
  Math.abs(endDate.getTime() - startDate.getTime());

const isAllowedGranularityByDataPointCount = (
  duration: number,
  granularity: AnalyticsGranularity,
): boolean => {
  if (granularity === AnalyticsGranularity.None) {
    return false;
  }
  const numPoints = duration / GRANULARITY_TO_MILLIS_FOR_DATA_POINT_ESTIMATE[granularity];
  return numPoints <= MAX_VISIBLE_POINTS && numPoints >= MIN_VISIBLE_POINTS;
};

const isAllowedGranularityByDuration = (
  duration: number,
  granularity: AnalyticsGranularity,
): boolean => {
  if (duration > YEAR_MS) {
    return (
      granularity === AnalyticsGranularity.OneWeek || granularity === AnalyticsGranularity.OneMonth
    );
  }
  return true;
};

const isAllowedGranularity = (duration: number, granularity: AnalyticsGranularity): boolean =>
  isAllowedGranularityByDataPointCount(duration, granularity) &&
  isAllowedGranularityByDuration(duration, granularity);

const GRANULARITIES_BY_DURATION_ASCENDING = UI_INTERVAL_GRANULARITIES.map((granularity) => ({
  granularity,
  duration: GRANULARITY_TO_MILLIS_FOR_DATA_POINT_ESTIMATE[granularity],
})).sort((a, b) => a.duration - b.duration);

export const computeAllowedGranularities = ({
  startDate,
  endDate,
  granularities: givenGranularities,
}: {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly granularities: readonly AnalyticsGranularity[];
}): AnalyticsGranularity[] => {
  if (!givenGranularities.length) {
    return [];
  }

  const includesNone = givenGranularities.includes(AnalyticsGranularity.None);
  const nonDurationGranularities = includesNone ? [AnalyticsGranularity.None] : [];

  const duration = getDurationMillis({ startDate, endDate });
  const allowedGranularities = givenGranularities.filter((x) => isAllowedGranularity(duration, x));
  if (allowedGranularities.length) {
    return [...allowedGranularities, ...nonDurationGranularities];
  }

  const givenGranularitiesByDurationDescending = GRANULARITIES_BY_DURATION_ASCENDING.filter(
    ({ granularity }) => givenGranularities.includes(granularity),
  ).sort((a, b) => b.duration - a.duration);

  const closestGranularity = givenGranularitiesByDurationDescending[0]?.granularity ?? null;
  return closestGranularity
    ? [closestGranularity, ...nonDurationGranularities]
    : [...nonDurationGranularities];
};

export const getClosestAllowedGranularity = ({
  startDate,
  endDate,
  granularity: givenGranularity,
  supportedGranularities,
}: {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly granularity: AnalyticsGranularity;
  readonly supportedGranularities?: readonly AnalyticsGranularity[];
}): AnalyticsGranularity => {
  if (
    givenGranularity === AnalyticsGranularity.None &&
    (!supportedGranularities || supportedGranularities.includes(givenGranularity))
  ) {
    return givenGranularity;
  }

  const allowedGranularities = computeAllowedGranularities({
    startDate,
    endDate,
    granularities: UI_INTERVAL_GRANULARITIES.filter(
      (x) => supportedGranularities?.includes(x) ?? true,
    ),
  });

  if (!allowedGranularities.length) {
    // Cumulative-only metrics have no interval to compare by duration.
    return supportedGranularities?.includes(AnalyticsGranularity.None)
      ? AnalyticsGranularity.None
      : givenGranularity;
  }

  if (allowedGranularities.includes(givenGranularity)) {
    return givenGranularity;
  }

  const givenIdx = GRANULARITIES_BY_DURATION_ASCENDING.findIndex(
    ({ granularity }) => granularity === givenGranularity,
  );
  const closestIdx = allowedGranularities.reduce((acc, granularity) => {
    const idx = GRANULARITIES_BY_DURATION_ASCENDING.findIndex(
      ({ granularity: allowedGranularity }) => allowedGranularity === granularity,
    );
    return Math.abs(idx - givenIdx) < Math.abs(acc - givenIdx) ? idx : acc;
  }, Infinity);

  return GRANULARITIES_BY_DURATION_ASCENDING[closestIdx]?.granularity ?? givenGranularity;
};

export const getSeriesDefaultGranularity = (
  startDate: Date,
  endDate: Date,
): AnalyticsGranularity => {
  const duration = getDurationMillis({ startDate, endDate });
  if (duration <= HOUR_MS) {
    return AnalyticsGranularity.OneMinute;
  }
  if (duration <= TWO_DAYS * DAY_MS) {
    return AnalyticsGranularity.HalfHour;
  }
  if (duration >= YEAR_MS) {
    return AnalyticsGranularity.OneWeek;
  }
  return AnalyticsGranularity.OneDay;
};
