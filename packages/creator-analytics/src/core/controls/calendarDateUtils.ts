import { dateTimeFormatter } from '@rbx/core';
import {
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
} from '../types/metadata';
import {
  AnalyticsDateRangeType,
  AnalyticsGranularity,
  type AnalyticsDateRangeType as TAnalyticsDateRangeType,
  type AnalyticsGranularity as TAnalyticsGranularity,
} from '../types/protocol';

const DAYS_IN_LAST_3_DAYS = 3;
const DAYS_IN_LAST_7_DAYS = 7;
const DAYS_IN_LAST_28_DAYS = 28;
const DAYS_IN_LAST_56_DAYS = 56;
const DAYS_IN_LAST_90_DAYS = 90;

// Analytics stores all calendar dates as UTC midnight so the chart data layer
// can slice and snap consistently regardless of the user's timezone.
// Foundation DateTimePicker compares and emits dates using local-time getters,
// so picker inputs must be projected onto local calendar days at the boundary.
export const utcMidnightToLocalCalendarDate = (date: Date): Date =>
  new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

export const localCalendarDateToUtcMidnight = (date: Date): Date =>
  new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

export const isLocalMidnight = (date: Date): boolean =>
  date.getHours() === 0 &&
  date.getMinutes() === 0 &&
  date.getSeconds() === 0 &&
  date.getMilliseconds() === 0;

export const isUtcMidnight = (date: Date): boolean =>
  date.getUTCHours() === 0 &&
  date.getUTCMinutes() === 0 &&
  date.getUTCSeconds() === 0 &&
  date.getUTCMilliseconds() === 0;

export const normalizeCalendarPickerDate = (date: Date): Date =>
  isLocalMidnight(date) ? localCalendarDateToUtcMidnight(date) : date;

export const toDateTimePickerDate = (date: Date): Date =>
  isUtcMidnight(date) ? utcMidnightToLocalCalendarDate(date) : date;

export const DATE_RANGE_OFFSET_DAYS: Readonly<Record<TAnalyticsDateRangeType, number>> = {
  [AnalyticsDateRangeType.Last1Hour]: 0,
  [AnalyticsDateRangeType.Last1Day]: 0,
  [AnalyticsDateRangeType.Last3Days]: DAYS_IN_LAST_3_DAYS,
  [AnalyticsDateRangeType.Last7Days]: DAYS_IN_LAST_7_DAYS,
  [AnalyticsDateRangeType.Last28Days]: DAYS_IN_LAST_28_DAYS,
  [AnalyticsDateRangeType.Last56Days]: DAYS_IN_LAST_56_DAYS,
  [AnalyticsDateRangeType.Last90Days]: DAYS_IN_LAST_90_DAYS,
  [AnalyticsDateRangeType.Custom]: 0,
};

export const DATE_RANGE_LABEL_DESCRIPTORS: Readonly<
  Record<TAnalyticsDateRangeType, TranslationDescriptor>
> = {
  [AnalyticsDateRangeType.Last1Hour]: {
    key: 'Label.LastOneHour',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last1Day]: {
    key: 'Label.LastOneDay',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last3Days]: {
    key: 'Label.LastThreeDays',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last7Days]: {
    key: 'Label.LastSevenDays',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last28Days]: {
    key: 'Label.LastTwentyEightDays',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last56Days]: {
    key: 'Label.LastFiftySixDays',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Last90Days]: {
    key: 'Label.LastNinetyDays',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsDateRangeType.Custom]: {
    key: 'Label.DateCustom',
    namespace: ANALYTICS_NAMESPACE,
  },
};

export const AnalyticsSingleDateType = {
  MostRecent: 'MostRecent',
  SevenDaysAgo: 'SevenDaysAgo',
  ThirtyDaysAgo: 'ThirtyDaysAgo',
  SixtyDaysAgo: 'SixtyDaysAgo',
  NinetyDaysAgo: 'NinetyDaysAgo',
  ThreeSixtyFiveDaysAgo: 'ThreeSixtyFiveDaysAgo',
  Custom: 'Custom',
} as const;

export type AnalyticsSingleDateType =
  (typeof AnalyticsSingleDateType)[keyof typeof AnalyticsSingleDateType];

export const SINGLE_DATE_LABEL_DESCRIPTORS: Readonly<
  Record<AnalyticsSingleDateType, TranslationDescriptor>
> = {
  [AnalyticsSingleDateType.MostRecent]: {
    key: 'Label.MostRecent',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.SevenDaysAgo]: {
    key: 'Label.SevenDaysAgo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.ThirtyDaysAgo]: {
    key: 'Label.ThirtyDaysAgo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.SixtyDaysAgo]: {
    key: 'Label.SixtyDaysAgo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.NinetyDaysAgo]: {
    key: 'Label.NinetyDaysAgo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.ThreeSixtyFiveDaysAgo]: {
    key: 'Label.ThreeSixtyFiveDaysAgo',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsSingleDateType.Custom]: {
    key: 'Label.DateCustom',
    namespace: ANALYTICS_NAMESPACE,
  },
};

export const GRANULARITY_LABEL_DESCRIPTORS: Readonly<
  Record<TAnalyticsGranularity, TranslationDescriptor>
> = {
  [AnalyticsGranularity.OneMonth]: {
    key: 'Label.Granularity.Monthly',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.OneWeek]: {
    key: 'Label.Granularity.Weekly',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.OneDay]: {
    key: 'Label.Granularity.Daily',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.OneHour]: {
    key: 'Label.Granularity.Hourly',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.HalfHour]: {
    key: 'Label.Granularity.ThirtyMinutely',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.OneMinute]: {
    key: 'Label.Granularity.Minutely',
    namespace: ANALYTICS_NAMESPACE,
  },
  [AnalyticsGranularity.None]: {
    key: 'Label.Granularity.Cumulative',
    namespace: ANALYTICS_NAMESPACE,
  },
};

export const shiftLocalizedDateValueFromUserTimezoneToUTC = (valueGiven: Date): Date => {
  const offsetMinutes = valueGiven.getTimezoneOffset();
  const newValue = new Date(valueGiven);
  newValue.setMinutes(valueGiven.getMinutes() + offsetMinutes);
  return newValue;
};

export const formatCoreSingleDate = (
  locale: string,
  dateGiven: Date,
  dateGivenTimezone: 'UTC' | 'Local' = 'UTC',
  withoutYear = false,
  omitLeadingZero = false,
): string => {
  const date =
    dateGivenTimezone === 'Local'
      ? dateGiven
      : shiftLocalizedDateValueFromUserTimezoneToUTC(dateGiven);

  if (withoutYear) {
    return dateTimeFormatter(locale).getCustomDateTime(date, {
      month: 'short',
      day: omitLeadingZero ? 'numeric' : '2-digit',
    });
  }

  return dateTimeFormatter(locale).getCustomDateTime(date, {
    timeStyle: undefined,
  });
};

export const formatCoreDateRange = (
  locale: string,
  startDate: Date,
  endDate: Date,
  dateGivenTimezone: 'UTC' | 'Local' = 'UTC',
  withoutYear = false,
  omitLeadingZero = false,
): string => {
  const startString = formatCoreSingleDate(
    locale,
    startDate,
    dateGivenTimezone,
    withoutYear,
    omitLeadingZero,
  );
  const endString = formatCoreSingleDate(
    locale,
    endDate,
    dateGivenTimezone,
    withoutYear,
    omitLeadingZero,
  );
  return `${startString} - ${endString}`;
};
