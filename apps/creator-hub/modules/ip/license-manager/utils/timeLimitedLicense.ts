import type { LicenseDurationResponse } from '@rbx/client-content-licensing-api/v1';
import { LicenseDurationType } from '@rbx/client-content-licensing-api/v1';
import { dateTimeFormatter } from '@rbx/core';
import { Locale } from '@rbx/intl';
import { mockIntlTranslateForTests } from '../../test-utils/mockIntlTranslate';
import { MS_PER_DAY } from '../constants';

// These day counts stay defined here. The backend validates the same values,
// but create and edit license still send and return them as integers.
export enum LicenseDurationBucket {
  ThreeDays = 3,
  SevenDays = 7,
  FourteenDays = 14,
  OneMonth = 30, // Rough approx as placeholder
  ThreeMonths = 90, // Rough approx as placeholder
}

export const allDurationBucketsSorted = (
  Object.values(LicenseDurationBucket) as (string | number)[]
)
  .filter((v): v is LicenseDurationBucket => typeof v === 'number')
  .sort((a, b) => a - b);

// All LicenseDurationBucket enums except the largest bucket
export const minimumDurationBuckets: LicenseDurationBucket[] = allDurationBucketsSorted.slice(
  0,
  -1,
);

// All LicenseDurationBucket enums except the smallest bucket
export const maximumDurationBuckets: LicenseDurationBucket[] = allDurationBucketsSorted.slice(1);

/** Minimum and maximum dropdown options; both offer every bucket when fixed durations are allowed. */
export const getDurationBucketOptions = (
  allowFixedDuration: boolean,
): { minimum: LicenseDurationBucket[]; maximum: LicenseDurationBucket[] } =>
  allowFixedDuration
    ? { minimum: allDurationBucketsSorted, maximum: allDurationBucketsSorted }
    : { minimum: minimumDurationBuckets, maximum: maximumDurationBuckets };

/** Translates the duration label keys, all in the AgreementsManager namespace. */
export type DurationTranslate = (
  key: DurationLabelKey,
  args?: {
    [key: string]: string;
  },
) => string;

/** Keys the duration helpers translate; each must exist in the AgreementsManager namespace. */
type DurationLabelKey =
  | 'Label.Unknown'
  | 'Label.Perpetual'
  | 'Label.LicenseDateRangeNumDaysOther'
  | 'Label.LicenseDateRangeNumMonthsOne'
  | 'Label.LicenseDateRangeNumMonthsOther'
  | 'Label.DurationRangeWithValues';

/**
 * Helper to fetch the appropriate translation key for the duration bucket.
 */
export const getLabelForDurationBucket = (
  bucket: LicenseDurationBucket,
  translate: DurationTranslate,
  unknownLabel: string,
) => {
  switch (bucket) {
    case LicenseDurationBucket.ThreeDays:
    case LicenseDurationBucket.SevenDays:
    case LicenseDurationBucket.FourteenDays:
      return translate('Label.LicenseDateRangeNumDaysOther', { count: String(bucket) });
    case LicenseDurationBucket.OneMonth:
      return translate('Label.LicenseDateRangeNumMonthsOne');
    case LicenseDurationBucket.ThreeMonths:
      // Bucket value is 90, not 3 but we want the label to resolve to '3 months'
      return translate('Label.LicenseDateRangeNumMonthsOther', { count: '3' });
    default:
      return unknownLabel;
  }
};

/**
 * Matcher for Testing Library `getByRole('option', { name })` on duration bucket menu items.
 * Normalizes whitespace because MUI accessible names can differ from pretty-printed
 * `JSON.stringify(args, null, 2)` from the intl Jest mock.
 *
 * When `translate` is omitted, uses {@link mockIntlTranslateForTests} (same shape as the Jest
 * `@rbx/intl` mock). Pass an explicit `translate` when matching a different implementation.
 */
export function matchDurationBucketSelectOption(
  bucket: LicenseDurationBucket,
  translate: (key: string, args?: { [key: string]: string }) => string = mockIntlTranslateForTests,
) {
  const expected = getLabelForDurationBucket(bucket, translate, translate('Label.UnknownDuration'))
    .replaceAll(/\s+/g, ' ')
    .trim();

  return (accessibleName: string) => accessibleName.replaceAll(/\s+/g, ' ').trim() === expected;
}

/**
 * Normalizes duration table cell text for RTL assertions. The Jest intl mock nests
 * `JSON.stringify` output inside another `translate` call; the DOM can differ in
 * whitespace and in how `\"` / `\n` appear vs real quotes and newlines.
 */
export function normalizeDurationRangeCellText(s: string): string {
  return s.replaceAll('\\"', '"').replaceAll('\\n', '\n').replaceAll(/\s+/g, ' ').trim();
}

/** i18n keys returned by {@link validateDurationBuckets} when validation fails */
export type DurationBucketValidationErrorKey =
  | 'Error.SameMinMaxDurationRange'
  | 'Error.MinLargerThanMaxDurationRange';

/**
 * Validates minimum vs maximum duration bucket selections.
 * Equal buckets are valid only when `allowFixedDuration` is true.
 * Returns `true` when valid, or a translation key to pass to `translate` at the call site.
 */
export const validateDurationBuckets =
  (isMinBucket: boolean, otherBucket?: LicenseDurationBucket, allowFixedDuration = false) =>
  (currentBucket?: LicenseDurationBucket): true | DurationBucketValidationErrorKey => {
    if (currentBucket && otherBucket) {
      if (!allowFixedDuration && currentBucket === otherBucket) {
        return 'Error.SameMinMaxDurationRange';
      }
      if (isMinBucket && currentBucket > otherBucket) {
        return 'Error.MinLargerThanMaxDurationRange';
      }
      if (!isMinBucket && currentBucket < otherBucket) {
        return allowFixedDuration
          ? 'Error.MinLargerThanMaxDurationRange'
          : 'Error.SameMinMaxDurationRange';
      }
    }

    return true;
  };

const isLicenseDurationBucket = (value: number): value is LicenseDurationBucket =>
  allDurationBucketsSorted.some((bucket) => bucket === value);

/**
 * Helper to check if numDays is a LicenseDurationBucket value, otherwise return undefined.
 */
export const convertNumDaysToDurationBucket = (
  numDays?: number,
): LicenseDurationBucket | undefined => {
  if (!numDays) {
    return undefined;
  }
  return isLicenseDurationBucket(numDays) ? numDays : undefined;
};

/**
 * Helper to fetch what label to show based on the license's duration.
 * Used in license table.
 */
export const getDurationRangeLabel = (
  translate: (
    key: string,
    args?: {
      [key: string]: string;
    },
  ) => string,
  licenseDuration?: LicenseDurationResponse | null,
) => {
  if (!licenseDuration || !licenseDuration.durationType) {
    return translate('Label.Unknown');
  }

  const { durationType, timeBounds } = licenseDuration;
  if (durationType === LicenseDurationType.Perpetual) {
    return translate('Label.Perpetual');
  }

  if (durationType === LicenseDurationType.TimeLimited && timeBounds && timeBounds.minMax) {
    const { minDays, maxDays } = timeBounds.minMax;
    const minBucket = convertNumDaysToDurationBucket(minDays);
    const maxBucket = convertNumDaysToDurationBucket(maxDays);
    const minLabel =
      minBucket !== undefined
        ? getLabelForDurationBucket(minBucket, translate, translate('Label.Unknown'))
        : translate('Label.Unknown');
    const maxLabel =
      maxBucket !== undefined
        ? getLabelForDurationBucket(maxBucket, translate, translate('Label.Unknown'))
        : translate('Label.Unknown');
    return translate('Label.DurationRangeWithValues', {
      minValue: minLabel,
      maxValue: maxLabel,
    });
  }

  return translate('Label.Unknown');
};

/**
 * Builds `licenseDuration` for create/update license API requests.
 * The backend rejects `timeBounds` unless `durationType` is TimeLimited.
 */
export const buildLicenseDurationForRequest = (
  durationType: LicenseDurationType,
  minMax?: { minDays?: number; maxDays?: number },
) => {
  if (durationType === LicenseDurationType.TimeLimited) {
    return {
      durationType,
      timeBounds: {
        minMax: {
          minDays: minMax?.minDays,
          maxDays: minMax?.maxDays,
        },
      },
    };
  }
  return { durationType };
};

/**
 * Returns the given date at UTC midnight (00:00:00.000).
 * Used for calendar-day comparisons in UTC.
 */
const getUtcMidnight = (date: Date | string | null | undefined): Date | null => {
  if (date == null) {
    return null;
  }
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

/**
 * True when the current date is within 72 hours of the given date's UTC calendar day.
 */
export const isWithinThreeDaysOfDate = (date: Date | string | null | undefined): boolean => {
  const normalizedDate = getUtcMidnight(date);
  if (!normalizedDate) {
    return false;
  }
  const MS_PER_72_HOURS = 3 * MS_PER_DAY;
  return Math.abs(Date.now() - normalizedDate.getTime()) <= MS_PER_72_HOURS;
};

/**
 * Formats a date range for display based on the user's locale (e.g. "Jan 7 - Jan 16, 2026").
 * When the range spans two calendar years, includes the year on both bounds (e.g. "Dec 31, 2026 - Jan 2, 2027").
 */
export const getDateRangeLabel = (
  startDate: Date | null | undefined,
  endDate: Date | null | undefined,
  locale: Locale = Locale.English,
): string => {
  if (!startDate || !endDate) {
    return '';
  }
  const formatter = dateTimeFormatter(locale);
  const formatMonthDay = (d: Date) =>
    formatter.getCustomDateTime(d, { month: 'short', day: 'numeric' });
  const formatMonthDayYear = (d: Date) =>
    formatter.getCustomDateTime(d, { year: 'numeric', month: 'short', day: 'numeric' });

  const startYear = startDate.getFullYear();
  const endYear = endDate.getFullYear();
  if (startYear !== endYear) {
    return `${formatMonthDayYear(startDate)} - ${formatMonthDayYear(endDate)}`;
  }

  return `${formatMonthDay(startDate)} - ${formatMonthDay(endDate)}, ${startYear}`;
};
