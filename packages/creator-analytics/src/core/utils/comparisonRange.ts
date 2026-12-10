import { AnalyticsDateRangeType, AnalyticsGranularity } from '../types/protocol';
import { DAY_MS, HALF_HOUR_MS, HOUR_MS, MINUTE_MS, WEEK_MS } from './time';

const DAYS_PER_MONTH_APPROX = 30;
const SEVEN_DAYS = 7;
const FOURTEEN_DAYS = 14;
const TWENTY_EIGHT_DAYS = 28;

export const ComparisonOffset = ['7d', '14d', '28d'] as const;
export type TComparisonOffset = (typeof ComparisonOffset)[number];

export const COMPARISON_RELATIVE_OFFSET_TO_MS: Record<TComparisonOffset, number> = {
  '7d': SEVEN_DAYS * DAY_MS,
  '14d': FOURTEEN_DAYS * DAY_MS,
  '28d': TWENTY_EIGHT_DAYS * DAY_MS,
};

export type ComparisonRangePolicy = 'shortRangeOnly' | 'allRanges';

export const LONG_RANGE_COMPARISON_MINIMUM_DAYS = 180;

const INCLUSIVE_ENDPOINT_DAY_OFFSET = 1;

const getUTCDayTimestamp = (date: Date): number =>
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

export const isComparisonRangeAllowed = (
  timeSpec: { readonly startTime: Date; readonly endTime: Date },
  rangePolicy: ComparisonRangePolicy = 'shortRangeOnly',
): boolean => {
  if (rangePolicy === 'allRanges') {
    return true;
  }
  const endpointSpanMs = Math.abs(
    getUTCDayTimestamp(timeSpec.endTime) - getUTCDayTimestamp(timeSpec.startTime),
  );
  const inclusiveRangeDays = endpointSpanMs / DAY_MS + INCLUSIVE_ENDPOINT_DAY_OFFSET;
  return inclusiveRangeDays < LONG_RANGE_COMPARISON_MINIMUM_DAYS;
};

export const millisecondsInInterval = (granularity: AnalyticsGranularity): number => {
  switch (granularity) {
    case AnalyticsGranularity.OneHour:
      return HOUR_MS;
    case AnalyticsGranularity.HalfHour:
      return HALF_HOUR_MS;
    case AnalyticsGranularity.OneMinute:
      return MINUTE_MS;
    case AnalyticsGranularity.OneDay:
      return DAY_MS;
    case AnalyticsGranularity.OneWeek:
      return WEEK_MS;
    case AnalyticsGranularity.OneMonth:
      return DAY_MS * DAYS_PER_MONTH_APPROX;
    case AnalyticsGranularity.None:
      throw new Error('Ungrouped data points represent variable length intervals.');
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled metric granularity ${String(exhaustiveCheck)}`);
    }
  }
};

/**
 * Whether a range type's bounds describe a duration rather than a set of whole
 * days. `Last1Hour` and `Last1Day` resolve to `end - 1 hour` and `end - 1 day`,
 * while `Last3Days` and everything longer resolve to `end - (n - 1) days` and so
 * include both endpoints. See `calculateDatesFromRangeType`.
 *
 * `Custom` is not a duration preset — its end-inclusiveness is decided from the
 * window itself in {@link getComparisonWindowGranularity}.
 *
 * Exhaustive so a new preset cannot silently inherit a one-day offset.
 */
const IS_HALF_OPEN_DATE_RANGE_TYPE: Record<AnalyticsDateRangeType, boolean> = {
  [AnalyticsDateRangeType.Last1Hour]: true,
  [AnalyticsDateRangeType.Last1Day]: true,
  [AnalyticsDateRangeType.Last3Days]: false,
  [AnalyticsDateRangeType.Last7Days]: false,
  [AnalyticsDateRangeType.Last28Days]: false,
  [AnalyticsDateRangeType.Last56Days]: false,
  [AnalyticsDateRangeType.Last90Days]: false,
  [AnalyticsDateRangeType.Custom]: false,
};

const isUtcMidnight = (time: Date): boolean =>
  time.getUTCHours() === 0 &&
  time.getUTCMinutes() === 0 &&
  time.getUTCSeconds() === 0 &&
  time.getUTCMilliseconds() === 0;

/**
 * `Custom` windows from the picker are UTC-midnight day ranges. The same
 * `rangeType` also arrives from raw epoch-ms query params with no midnight
 * normalization, including hour-wide explore-mode zooms. Those must abut like
 * `Last1Hour`, not inherit a one-day gap larger than the window itself.
 */
const isEndInclusiveCustomWindow = (startTime: Date, endTime: Date): boolean => {
  const durationMs = endTime.getTime() - startTime.getTime();
  return durationMs >= DAY_MS || (isUtcMidnight(startTime) && isUtcMidnight(endTime));
};

/**
 * The window a comparison range is derived from.
 *
 * Taken whole rather than as loose start/end dates because the previous-period
 * offset depends on `rangeType`, the window bounds, and `snapGranularity`: see
 * {@link getComparisonWindowGranularity}. `rangeType` must be the preset the
 * window was derived from — not `Custom` from snapping explicit bounds.
 */
export type CoreComparisonRangeTimeSpec = {
  readonly startTime: Date;
  readonly endTime: Date;
  readonly rangeType: AnalyticsDateRangeType;
  readonly snapGranularity?: AnalyticsGranularity;
};

export type CoreComparisonRangeSpec = {
  readonly granularity: AnalyticsGranularity;
  readonly relativeOffset?: TComparisonOffset;
  readonly customStartDate?: Date;
};

/**
 * The granularity that defines a spec's comparison window.
 *
 * A bucketed query steps its comparison window back by one bucket. `None` has no
 * bucket of its own, so the step comes from the range instead: half-open ranges
 * abut exactly, while day-granular ranges include both endpoints and need a full
 * day of separation to stop the previous period overlapping the current one.
 *
 * Half-open presets (`Last1Hour`, `Last1Day`) always abut. End-inclusiveness is
 * a property of the range, not of the data's grain, so `snapGranularity` is
 * consulted only after that classification — specs that already know the grain
 * behind an end-inclusive cumulative query (item analytics, experimentation)
 * can still declare it there.
 *
 * `Custom` is classified from the window: UTC-midnight bounds or a span of at
 * least a day are treated as end-inclusive; shorter unaligned windows abut.
 *
 * `rangeType` must be the preset the window was derived from. Snapping rewrites
 * start/end but must not collapse the type to `Custom`, or Last1Hour/Last1Day
 * would look end-inclusive on the fetch path.
 *
 * Resolving the grain here also keeps `None` away from
 * {@link millisecondsInInterval}, which has no interval to report for it.
 */
export const getComparisonWindowGranularity = (
  granularity: AnalyticsGranularity,
  timeSpec: CoreComparisonRangeTimeSpec,
): AnalyticsGranularity => {
  if (granularity !== AnalyticsGranularity.None) {
    return granularity;
  }
  if (IS_HALF_OPEN_DATE_RANGE_TYPE[timeSpec.rangeType]) {
    return AnalyticsGranularity.None;
  }
  if (
    timeSpec.rangeType === AnalyticsDateRangeType.Custom &&
    !isEndInclusiveCustomWindow(timeSpec.startTime, timeSpec.endTime)
  ) {
    return AnalyticsGranularity.None;
  }
  if (timeSpec.snapGranularity) {
    return timeSpec.snapGranularity;
  }
  return AnalyticsGranularity.OneDay;
};

/**
 * Determines if the comparison window abuts the start of the main window rather
 * than sitting one whole bucket behind it.
 *
 * Sub-daily granularities use a zero offset so consecutive windows share
 * timestamps — 4:30 PM on the 1st against 4:30 PM on the 7th. They appear on
 * half-open presets and on `Custom` hour-scale windows. Day-and-coarser
 * granularities sit one bucket behind because those windows include both
 * endpoints.
 *
 * `None` reaching this point means no grain could be resolved for a cumulative
 * query, which only happens on a half-open range; see
 * {@link getComparisonWindowGranularity}.
 */
export const shouldAlignComparisonSeriesEndWithMainSeriesStart = (
  granularity: AnalyticsGranularity,
): boolean => {
  switch (granularity) {
    case AnalyticsGranularity.OneWeek:
    case AnalyticsGranularity.OneMonth:
    case AnalyticsGranularity.OneDay:
      return false;
    case AnalyticsGranularity.None:
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneMinute:
      return true;
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled metric granularity ${String(exhaustiveCheck)}`);
    }
  }
};

export const ComparisonTimeRangeOffset = {
  useOffsetForInclusiveDateRange: 'useOffsetForInclusiveDateRange',
  disableOffsetForExclusiveDateRange: 'disableOffsetForExclusiveDateRange',
} as const;
export type ComparisonTimeRangeOffset =
  (typeof ComparisonTimeRangeOffset)[keyof typeof ComparisonTimeRangeOffset];

export const getComparisonTimeRange = (
  startDate: Date,
  endDate: Date,
  granularity: AnalyticsGranularity,
  offsetForInclusiveDateRange?: ComparisonTimeRangeOffset,
): { comparisonStartDate: Date; comparisonEndDate: Date } => {
  const duration = endDate.getTime() - startDate.getTime();
  const offsetType =
    offsetForInclusiveDateRange ??
    (shouldAlignComparisonSeriesEndWithMainSeriesStart(granularity)
      ? ComparisonTimeRangeOffset.disableOffsetForExclusiveDateRange
      : ComparisonTimeRangeOffset.useOffsetForInclusiveDateRange);
  const offset =
    offsetType === ComparisonTimeRangeOffset.useOffsetForInclusiveDateRange
      ? millisecondsInInterval(granularity)
      : 0;
  const comparisonEndDate = new Date(startDate.getTime() - offset);
  return {
    comparisonStartDate: new Date(comparisonEndDate.getTime() - duration),
    comparisonEndDate,
  };
};

/**
 * Returns the [start, end] window for the comparison series.
 *
 * - When `relativeOffset` is set (`'7d' | '14d' | '28d'`), shifts the main
 *   window backwards by that fixed amount. The fetch layer and chart adapter
 *   must both use this helper so the requested range and the rendered range
 *   stay in sync.
 * - When `customStartDate` is set, anchors the comparison window to that
 *   start date while preserving the main window duration.
 * - When `relativeOffset` is undefined, falls back to the legacy
 *   "previous period" behavior (window immediately preceding the main one).
 */
export const getComparisonRange = (
  timeSpec: CoreComparisonRangeTimeSpec,
  granularity: AnalyticsGranularity,
  relativeOffset?: TComparisonOffset,
  customStartDate?: Date,
): { comparisonStartDate: Date; comparisonEndDate: Date } => {
  const { startTime, endTime } = timeSpec;
  if (customStartDate) {
    const durationMs = endTime.getTime() - startTime.getTime();
    return {
      comparisonStartDate: customStartDate,
      comparisonEndDate: new Date(customStartDate.getTime() + durationMs),
    };
  }
  if (relativeOffset) {
    const offsetMs = COMPARISON_RELATIVE_OFFSET_TO_MS[relativeOffset];
    return {
      comparisonStartDate: new Date(startTime.getTime() - offsetMs),
      comparisonEndDate: new Date(endTime.getTime() - offsetMs),
    };
  }
  return getComparisonTimeRange(
    startTime,
    endTime,
    getComparisonWindowGranularity(granularity, timeSpec),
  );
};

export const getStrictestRetentionDaysFromMeta = (
  metricsMeta: readonly { readonly retentionDurationDays: number }[],
): number | undefined => {
  const [firstMeta, ...otherMeta] = metricsMeta;
  if (!firstMeta) {
    return undefined;
  }
  return otherMeta.reduce(
    (strictest, meta) => Math.min(strictest, meta.retentionDurationDays),
    firstMeta.retentionDurationDays,
  );
};

export const isComparisonWithinRetentionDays = ({
  minRetentionDays,
  timeSpec,
  comparison,
  now = new Date(),
}: {
  readonly minRetentionDays: number | undefined;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly comparison: CoreComparisonRangeSpec;
  readonly now?: Date;
}): boolean => {
  if (minRetentionDays === undefined) {
    return true;
  }

  const { comparisonStartDate } = getComparisonRange(
    timeSpec,
    comparison.granularity,
    comparison.relativeOffset,
    comparison.customStartDate,
  );
  const retentionCutoff = new Date(now.getTime() - minRetentionDays * DAY_MS);
  return comparisonStartDate.getTime() >= retentionCutoff.getTime();
};
