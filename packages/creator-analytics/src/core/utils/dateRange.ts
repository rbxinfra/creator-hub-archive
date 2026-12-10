import { subDays } from '@rbx/core';
import { AnalyticsDateRangeType } from '../types/protocol';
import { DAY_MS, HOUR_MS } from './time';

const LAST_3_DAYS_OFFSET = 2;
const LAST_7_DAYS_OFFSET = 6;
const LAST_28_DAYS_OFFSET = 27;
const LAST_56_DAYS_OFFSET = 55;
const LAST_90_DAYS_OFFSET = 89;

// Date carries no date-only marker. Treat exact UTC midnight as a calendar date,
// even if it came from a timed picker; preserve local wall time for other instants.
const subtractCalendarDays = (end: Date, days: number): Date =>
  end.getTime() % DAY_MS === 0 ? new Date(end.getTime() - days * DAY_MS) : subDays(end, days);

/**
 * Preset date ranges paired with the approximate lookback window (ms) each
 * covers — i.e. how far before the end date its start sits, mirroring the
 * calendar offsets in {@link calculateDatesFromRangeType} (e.g. `Last7Days` =
 * end - 6 days). Ordered smallest → largest. `Custom` has no fixed duration, so
 * it's intentionally omitted.
 *
 * Single source of truth for preset → duration. Use this when you need the
 * presets in order; use {@link PRESET_DATE_RANGE_DURATION_MS} for O(1) lookups.
 */
export const PRESET_DATE_RANGE_DURATIONS_MS = [
  [AnalyticsDateRangeType.Last1Hour, HOUR_MS],
  [AnalyticsDateRangeType.Last1Day, DAY_MS],
  [AnalyticsDateRangeType.Last3Days, LAST_3_DAYS_OFFSET * DAY_MS],
  [AnalyticsDateRangeType.Last7Days, LAST_7_DAYS_OFFSET * DAY_MS],
  [AnalyticsDateRangeType.Last28Days, LAST_28_DAYS_OFFSET * DAY_MS],
  [AnalyticsDateRangeType.Last56Days, LAST_56_DAYS_OFFSET * DAY_MS],
  [AnalyticsDateRangeType.Last90Days, LAST_90_DAYS_OFFSET * DAY_MS],
] as const satisfies readonly (readonly [AnalyticsDateRangeType, number])[];

/** Lookup form of {@link PRESET_DATE_RANGE_DURATIONS_MS}; `Custom` omitted. */
export const PRESET_DATE_RANGE_DURATION_MS: Partial<Record<AnalyticsDateRangeType, number>> =
  Object.fromEntries(PRESET_DATE_RANGE_DURATIONS_MS);

export type CalculateDatesFromRangeTypeParams = {
  readonly rangeType: AnalyticsDateRangeType;
  readonly customMinTime?: number;
  readonly customMaxTime?: number;
  readonly maxEndDate: Date;
  readonly minStartDate: Date;
  readonly maxRangeDays?: number;
};

export function calculateDatesFromRangeType({
  rangeType,
  customMinTime,
  customMaxTime,
  maxEndDate,
  minStartDate,
  maxRangeDays,
}: CalculateDatesFromRangeTypeParams): { startDate: Date; endDate: Date } {
  const endDate = maxEndDate;

  switch (rangeType) {
    case AnalyticsDateRangeType.Last1Hour: {
      return { startDate: new Date(endDate.getTime() - HOUR_MS), endDate };
    }
    case AnalyticsDateRangeType.Last1Day: {
      return { startDate: new Date(endDate.getTime() - DAY_MS), endDate };
    }
    case AnalyticsDateRangeType.Last3Days: {
      const start = subtractCalendarDays(endDate, LAST_3_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
    case AnalyticsDateRangeType.Last7Days: {
      const start = subtractCalendarDays(endDate, LAST_7_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
    case AnalyticsDateRangeType.Last28Days: {
      const start = subtractCalendarDays(endDate, LAST_28_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
    case AnalyticsDateRangeType.Last56Days: {
      const start = subtractCalendarDays(endDate, LAST_56_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
    case AnalyticsDateRangeType.Last90Days: {
      const start = subtractCalendarDays(endDate, LAST_90_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
    case AnalyticsDateRangeType.Custom: {
      let start = customMinTime
        ? new Date(customMinTime)
        : subtractCalendarDays(endDate, LAST_28_DAYS_OFFSET);
      let end = customMaxTime ? new Date(customMaxTime) : endDate;

      if (start < minStartDate) {
        start = minStartDate;
      }
      if (end > maxEndDate) {
        end = maxEndDate;
      }

      if (maxRangeDays) {
        const maxRange = maxRangeDays * DAY_MS;
        if (end.getTime() - start.getTime() > maxRange) {
          start = new Date(end.getTime() - maxRange);
        }
      }

      if (start.getTime() > end.getTime()) {
        start = subtractCalendarDays(maxEndDate, LAST_28_DAYS_OFFSET);
        if (start < minStartDate) {
          start = minStartDate;
        }
        end = maxEndDate;
        if (start.getTime() > end.getTime()) {
          start = end;
        }
      }

      return { startDate: start, endDate: end };
    }
    default: {
      const start = subtractCalendarDays(endDate, LAST_28_DAYS_OFFSET);
      return { startDate: start, endDate };
    }
  }
}

export function getSafeDefaultRange(
  supportedRanges: readonly AnalyticsDateRangeType[] | undefined,
  preferredDefault?: AnalyticsDateRangeType,
): AnalyticsDateRangeType {
  if (!supportedRanges || supportedRanges.length === 0) {
    return preferredDefault ?? AnalyticsDateRangeType.Last28Days;
  }

  if (preferredDefault && supportedRanges.includes(preferredDefault)) {
    return preferredDefault;
  }

  return supportedRanges[0] ?? AnalyticsDateRangeType.Last28Days;
}
