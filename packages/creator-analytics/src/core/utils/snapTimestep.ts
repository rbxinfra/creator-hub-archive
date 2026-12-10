import { AnalyticsGranularity } from '../types/protocol';

const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const MINUTES_PER_HALF_HOUR = 30;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_WEEK = 7;
const SUNDAY_UTC_INDEX = 0;
const SUNDAY_BACKTRACK_DAYS = 6;
const FIRST_DAY_OF_MONTH = 1;

const MILLIS_IN_MINUTE = SECONDS_PER_MINUTE * MS_PER_SECOND;
const MILLIS_IN_HOUR = MINUTES_PER_HOUR * MILLIS_IN_MINUTE;
const MILLIS_IN_DAY = HOURS_PER_DAY * MILLIS_IN_HOUR;

const getTimeSpanMs = (granularity: AnalyticsGranularity): number | null => {
  switch (granularity) {
    case AnalyticsGranularity.None:
      return null;
    case AnalyticsGranularity.OneMinute:
      return MILLIS_IN_MINUTE;
    case AnalyticsGranularity.HalfHour:
      return MILLIS_IN_MINUTE * MINUTES_PER_HALF_HOUR;
    case AnalyticsGranularity.OneHour:
      return MILLIS_IN_HOUR;
    case AnalyticsGranularity.OneDay:
      return MILLIS_IN_DAY;
    case AnalyticsGranularity.OneWeek:
      return MILLIS_IN_DAY * DAYS_PER_WEEK;
    case AnalyticsGranularity.OneMonth:
      return null;
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

const snapToStep = (
  timestamp: Date,
  granularity: AnalyticsGranularity,
  options: { readonly snapToNext: boolean },
): Date => {
  const timespan = getTimeSpanMs(granularity);
  if (!timespan) {
    return timestamp;
  }
  const timestampMillis = timestamp.getTime();
  const remainder = timestampMillis % timespan;
  const snappedTimestamp = new Date(timestampMillis - remainder);
  if (options.snapToNext) {
    // Advance a whole step even when the timestamp already lies on a boundary.
    snappedTimestamp.setTime(snappedTimestamp.getTime() + timespan);
  }
  return snappedTimestamp;
};

// Daily and longer granularities assume UTC midnight data points.
export const snapToLatestStartTime = (timestamp: Date, granularity: AnalyticsGranularity): Date => {
  switch (granularity) {
    case AnalyticsGranularity.OneMonth: {
      const curDay = new Date(timestamp);
      curDay.setUTCDate(FIRST_DAY_OF_MONTH);
      curDay.setUTCHours(0, 0, 0, 0);
      return curDay;
    }
    case AnalyticsGranularity.OneWeek: {
      // Weeks start on Monday; Sunday (UTC day 0) belongs to the previous Monday.
      const curDay = new Date(timestamp);
      const dayOfWeek = curDay.getUTCDay();
      const diff = dayOfWeek === SUNDAY_UTC_INDEX ? SUNDAY_BACKTRACK_DAYS : dayOfWeek - 1;
      curDay.setUTCDate(curDay.getUTCDate() - diff);
      curDay.setUTCHours(0, 0, 0, 0);
      return curDay;
    }
    case AnalyticsGranularity.None:
    case AnalyticsGranularity.OneMinute:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.OneDay:
      return snapToStep(timestamp, granularity, { snapToNext: false });
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

const DEFAULT_END_SNAP_OPTIONS = { snapToNext: false } as const;

export const snapToLatestEndTime = (
  timestamp: Date,
  granularity: AnalyticsGranularity,
  options: { readonly snapToNext: boolean } = DEFAULT_END_SNAP_OPTIONS,
): Date => {
  switch (granularity) {
    case AnalyticsGranularity.OneMonth: {
      // The first and last bucket boundaries must use the same UTC month.
      const monthEnd = new Date(timestamp);
      monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
      monthEnd.setUTCHours(0, 0, 0, 0);
      return monthEnd;
    }
    case AnalyticsGranularity.OneWeek: {
      // Weekly ends align to the upcoming UTC Sunday, including today if Sunday.
      const curDay = new Date(timestamp);
      const dayOfWeek = curDay.getUTCDay();
      const diff = dayOfWeek === SUNDAY_UTC_INDEX ? 0 : DAYS_PER_WEEK - dayOfWeek;
      curDay.setUTCDate(curDay.getUTCDate() + diff);
      curDay.setUTCHours(0, 0, 0, 0);
      return curDay;
    }
    case AnalyticsGranularity.None:
    case AnalyticsGranularity.OneMinute:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.OneDay:
      return snapToStep(timestamp, granularity, options);
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};
