import type { DateRange } from '@rbx/client-price-configuration-api/v1';
import type { TDateRange } from '@rbx/foundation-ui';

/**
 * Date math for the reschedule picker. The base window is anchored on the viewer's local "today", and
 * each freeze is greyed on every local calendar day it overlaps — so greyed dates are timezone-local and
 * every selectable day is fully clear of the freeze (which the backend enforces on the absolute instant).
 */

export const MS_PER_MINUTE = 60 * 1000;
export const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

/** Display format for freeze dates in alerts, e.g. "Dec 19". */
export const FREEZE_DATE_FORMAT_OPTIONS = {
  month: 'short',
  day: 'numeric',
} as const satisfies Intl.DateTimeFormatOptions;

/** Reschedules are allowed up to this many weeks past the anchor date, or past a freeze inside the window. */
export const MAX_RESCHEDULE_WEEKS = 4;
const DAYS_PER_WEEK = 7;
const RESCHEDULE_WINDOW_DAYS = MAX_RESCHEDULE_WEEKS * DAYS_PER_WEEK;

/** Hard ceiling: never allow a reschedule more than this many days out, regardless of the event window. */
const LAST_POSSIBLE_DATE_OFFSET_DAYS = 180;

type RescheduleWindowParams = {
  eventStartTime: Date | null;
  freezeRanges: readonly DateRange[];
};

/** A freeze snapped to local days: `[from, until)` = [first greyed local day, first allowed local day). */
type FrozenDays = { from: Date; until: Date };

/** Returns a new Date offset from `date` by `days` calendar days, keeping the local time-of-day across DST. */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * The reschedule window before freezes are removed: `today → eventStart + 4 weeks` (or `today + 4 weeks` once
 * the event has started), pushed out to 4 weeks past the end of any freeze that falls inside it, and capped
 * at `today + 180 days`.
 */
function getRescheduleWindow({ eventStartTime, freezeRanges }: RescheduleWindowParams): TDateRange {
  const now = new Date();
  const absoluteMaxDate = addDays(now, LAST_POSSIBLE_DATE_OFFSET_DAYS);

  const windowAnchor = eventStartTime && eventStartTime > now ? eventStartTime : now;
  let windowEnd = addDays(windowAnchor, RESCHEDULE_WINDOW_DAYS);

  // Freezes are sorted, so each extension can pull the next freeze into the window.
  for (const { from, until } of toFrozenDays(freezeRanges)) {
    if (from.getTime() > windowEnd.getTime()) {
      break;
    }
    const extendedEnd = addDays(until, RESCHEDULE_WINDOW_DAYS);
    if (extendedEnd.getTime() > windowEnd.getTime()) {
      windowEnd = extendedEnd;
    }
  }

  return {
    startDate: now,
    endDate: absoluteMaxDate < windowEnd ? absoluteMaxDate : windowEnd,
  };
}

/**
 * The selectable reschedule windows: the reschedule window (see `getRescheduleWindow`), anchored on the
 * viewer's local "today", with the freeze (blackout) dates removed. Returns the allowed sub-windows, or `[]`
 * when every day in the window is frozen.
 */
export function getSelectableDateRanges(params: RescheduleWindowParams): TDateRange[] {
  return subtractFreezeDates(getRescheduleWindow(params), params.freezeRanges);
}

/** The freezes that grey out at least one day of the reschedule window, as inclusive local-day ranges. */
export function getFreezesInRescheduleWindow(params: RescheduleWindowParams): TDateRange[] {
  const window = getRescheduleWindow(params);
  const windowStart = floorToLocalDay(window.startDate);
  const windowEnd = floorToLocalDay(window.endDate);

  return toFrozenDays(params.freezeRanges)
    .filter(
      ({ from, until }) =>
        until.getTime() > windowStart.getTime() && from.getTime() <= windowEnd.getTime(),
    )
    .map(toInclusiveRange);
}

/** The freezes that haven't ended yet (including one in progress), as inclusive local-day ranges. */
export function getUpcomingFreezes(freezeRanges: readonly DateRange[]): TDateRange[] {
  const today = floorToLocalDay(new Date());
  return toFrozenDays(freezeRanges)
    .filter(({ until }) => until.getTime() > today.getTime())
    .map(toInclusiveRange);
}

/** `endDate` becomes the last greyed day, so displayed dates match what the picker shows. */
function toInclusiveRange({ from, until }: FrozenDays): TDateRange {
  return { startDate: from, endDate: addDays(until, -1) };
}

/** Local-midnight Date for the given calendar day. */
function localMidnight(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day);
}

/** Local midnight at or before `date` — the start of the local calendar day it falls in. */
function floorToLocalDay(date: Date): Date {
  return localMidnight(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Local midnight at or after `date` — the next local midnight, or `date` itself if already midnight. */
function ceilToLocalDay(date: Date): Date {
  const floored = floorToLocalDay(date);
  return floored.getTime() < date.getTime() ? addDays(floored, 1) : floored;
}

/**
 * Each freeze is greyed on every LOCAL day it overlaps: `from` snaps its start down to local midnight,
 * `until` snaps its end up — so partially-covered boundary days are greyed and selectable days stay clear.
 * The backend returns freezes sorted.
 */
function toFrozenDays(freezeRanges: readonly DateRange[]): FrozenDays[] {
  return freezeRanges.map((range) => ({
    from: floorToLocalDay(range.startDate),
    until: ceilToLocalDay(range.endDate),
  }));
}

/** Removes the freeze dates from `window`, returning the allowed sub-windows (or `[]` if all frozen). */
export function subtractFreezeDates(
  window: TDateRange,
  freezeRanges: readonly DateRange[],
): TDateRange[] {
  const windowStart = floorToLocalDay(window.startDate);
  const windowEnd = floorToLocalDay(window.endDate);

  const allowedRanges: TDateRange[] = [];
  let cursor = windowStart;

  for (const { from, until } of toFrozenDays(freezeRanges)) {
    if (until.getTime() <= cursor.getTime()) {
      continue; // freeze already behind the cursor
    }
    if (from.getTime() > windowEnd.getTime()) {
      break; // freeze past the window end
    }
    if (from.getTime() > cursor.getTime()) {
      allowedRanges.push({ startDate: cursor, endDate: addDays(from, -1) });
    }
    cursor = until;
  }

  if (cursor.getTime() <= windowEnd.getTime()) {
    allowedRanges.push({ startDate: cursor, endDate: windowEnd });
  }

  return allowedRanges;
}
