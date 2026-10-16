const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Date ranges offered for the trust level breakdown. The pipeline keeps about a month of data. */
export enum AntiCheatImpactDateRange {
  Last7Days = 'last7Days',
  Last28Days = 'last28Days',
}

export const ANTI_CHEAT_IMPACT_DATE_RANGES: readonly AntiCheatImpactDateRange[] = [
  AntiCheatImpactDateRange.Last7Days,
  AntiCheatImpactDateRange.Last28Days,
];

export const DEFAULT_ANTI_CHEAT_IMPACT_DATE_RANGE = AntiCheatImpactDateRange.Last28Days;

const DAYS_IN_RANGE: Record<AntiCheatImpactDateRange, number> = {
  [AntiCheatImpactDateRange.Last7Days]: 7,
  [AntiCheatImpactDateRange.Last28Days]: 28,
};

/** A `[startDate, endDate)` window of whole UTC days. */
export type AntiCheatImpactDateWindow = {
  startDate: Date;
  endDate: Date;
};

/** Floors a timestamp to UTC midnight. */
export const toUtcDay = (timeMs: number): number => Math.floor(timeMs / MS_PER_DAY) * MS_PER_DAY;

/**
 * The window for a date range. The pipeline lands one row per completed UTC day, so the window
 * ends at today's UTC midnight (exclusive) and covers the preceding whole days.
 */
export const getAntiCheatImpactDateWindow = (
  dateRange: AntiCheatImpactDateRange,
  now: Date = new Date(),
): AntiCheatImpactDateWindow => {
  const endMs = toUtcDay(now.getTime());
  return {
    startDate: new Date(endMs - DAYS_IN_RANGE[dateRange] * MS_PER_DAY),
    endDate: new Date(endMs),
  };
};
