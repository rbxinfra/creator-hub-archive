import { subDays } from '@rbx/core';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  DurationCategory,
  StartDateCategory,
  type GranularityConstraintRule,
  type GranularityUnavailableReason,
  type MetricMetadata,
  type TranslationDescriptor,
} from '../types/metadata';
import { AnalyticsGranularity, AnalyticsGranularityOrdering } from '../types/protocol';
import { snapToLatestStartTime } from './snapTimestep';

const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_WEEK = 7;
const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;
const ONE_HOUR_OFFSET = 1;
const ONE_DAY_OFFSET = 1;
const SEVEN_DAYS_OFFSET = 7;
const TWENTY_EIGHT_DAYS_OFFSET = 28;
const THREE_SIXTY_FIVE_DAYS_OFFSET = 365;

const MS_PER_HOUR = MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
const MS_PER_DAY = HOURS_PER_DAY * MS_PER_HOUR;

const DURATION_CATEGORY_THRESHOLDS: readonly (readonly [DurationCategory, number])[] = [
  [DurationCategory.LessThanOneHour, MS_PER_HOUR],
  [DurationCategory.LessThanOneDay, MS_PER_DAY],
  [DurationCategory.LessThanOneWeek, DAYS_PER_WEEK * MS_PER_DAY],
  [DurationCategory.LessThanOneMonth, DAYS_PER_MONTH * MS_PER_DAY],
  [DurationCategory.LessThanOneYear, DAYS_PER_YEAR * MS_PER_DAY],
  [DurationCategory.GreaterThanOneYear, Infinity],
];

const LAST_HOUR_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneMinute,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
];

const LAST_WEEK_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const SHORT_MONTH_DURATION_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneDay,
  AnalyticsGranularity.OneWeek,
];

const SUB_YEAR_DURATION_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneDay,
  AnalyticsGranularity.OneWeek,
  AnalyticsGranularity.OneMonth,
];

const MULTI_YEAR_DURATION_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneWeek,
  AnalyticsGranularity.OneMonth,
];

export const NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR: TranslationDescriptor = {
  key: 'Description.NeedsBreakdownForBarChart',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const getCurrentHourDate = (): Date => {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return now;
};

const subHours = (curr: Date, diff: number): Date => {
  const next = new Date(curr);
  next.setHours(curr.getHours() - diff);
  return next;
};

export type CoreGranularityOption<
  TGranularity extends string = AnalyticsGranularity,
  TKey = TranslationDescriptor,
> =
  | {
      readonly granularity: TGranularity;
      readonly isAllowed: true;
    }
  | {
      readonly granularity: TGranularity;
      readonly isAllowed: false;
      readonly unavailableReason?: GranularityUnavailableReason;
      readonly messageKey?: TKey;
    };

export type CorePageGranularityOption<
  TGranularity extends string = AnalyticsGranularity,
  TKey = TranslationDescriptor,
> =
  | {
      readonly granularity: TGranularity;
      readonly isAllowed: true;
      readonly isPartial?: true;
    }
  | {
      readonly granularity: TGranularity;
      readonly isAllowed: false;
      readonly unavailableReason?: GranularityUnavailableReason;
      readonly messageKey?: TKey;
    };

/**
 * An absent rule list leaves the date-range matrix in charge. A listed
 * granularity bypasses the matrix: an empty list denies it unconditionally;
 * otherwise at least one rule must match. Freshness is relative to endDate,
 * not wall-clock time, so pages using the latest available data tolerate lag.
 */
export const isGranularityAllowedByConstraints = <
  TGranularity extends string = AnalyticsGranularity,
>({
  constraints,
  granularity,
  startDate,
  endDate,
}: {
  constraints?: Readonly<Partial<Record<TGranularity, readonly GranularityConstraintRule[]>>>;
  granularity: TGranularity;
  startDate: Date;
  endDate: Date;
}): boolean => {
  const rules = constraints?.[granularity];
  if (rules == null) {
    return true;
  }
  if (rules.length === 0) {
    return false;
  }

  const durationMs = Math.abs(endDate.getTime() - startDate.getTime());

  return rules.some((rule) => {
    if (rule.type === 'freshness') {
      // Preserve the legacy MOST_RECENT_SEVEN_DAYS inclusive window: subtract
      // eight days and snap to midnight for seven full days of available data.
      const boundary = snapToLatestStartTime(
        subDays(endDate, rule.startWithinDays + ONE_DAY_OFFSET),
        AnalyticsGranularity.OneDay,
      );
      return startDate >= boundary;
    }
    return (
      (rule.minDurationMs == null || durationMs >= rule.minDurationMs) &&
      (rule.maxDurationMs == null || durationMs <= rule.maxDurationMs)
    );
  });
};

const classifyStartDateCategory = (startDate: Date, currentHourDate: Date): StartDateCategory => {
  const lastHourAgo = subHours(currentHourDate, ONE_HOUR_OFFSET);
  const today = new Date(currentHourDate);
  today.setHours(0, 0, 0, 0);
  const last1DayAgo = subDays(today, ONE_DAY_OFFSET);
  const sevenDaysAgo = subDays(today, SEVEN_DAYS_OFFSET);
  const last28DaysAgo = subDays(today, TWENTY_EIGHT_DAYS_OFFSET);
  const last365DaysAgo = subDays(today, THREE_SIXTY_FIVE_DAYS_OFFSET);

  if (startDate >= lastHourAgo) {
    return StartDateCategory.WithinLastHour;
  }
  if (startDate >= last1DayAgo) {
    return StartDateCategory.WithinLast1Day;
  }
  if (startDate >= sevenDaysAgo) {
    return StartDateCategory.WithinLast7Days;
  }
  if (startDate >= last28DaysAgo) {
    return StartDateCategory.WithinLast28Days;
  }
  if (startDate >= last365DaysAgo) {
    return StartDateCategory.WithinLast365Days;
  }
  return StartDateCategory.OneYearAgo;
};

const classifyDurationCategory = (startDate: Date, endDate: Date): DurationCategory | undefined => {
  const durationMs = Math.abs(endDate.getTime() - startDate.getTime());
  const match = DURATION_CATEGORY_THRESHOLDS.find(([, threshold]) => durationMs <= threshold);
  return match?.[0];
};

/**
 * Selects the available granularities for a metric's date range and breakdown.
 * Page `configConstraints` replace the matrix per granularity, so a supported
 * interval can opt into or out of a range that the matrix would otherwise decide.
 * Granularities absent from `configConstraints` keep the matrix behavior.
 */
export const getGranularityOptionsForMetricMeta = <TKey = TranslationDescriptor>({
  metricMeta,
  startDate,
  endDate,
  breakdown,
  isDurationBucketDimension,
  configConstraints,
  needsBreakdownMessageKey,
  currentHourDate = getCurrentHourDate(),
}: {
  metricMeta:
    | Pick<MetricMetadata, 'selectableGranularities' | 'allowedGranularitiesByStartDateCategory'>
    | undefined;
  startDate: Date;
  endDate: Date;
  breakdown?: readonly string[];
  isDurationBucketDimension: (dimension: string) => boolean;
  configConstraints?: Readonly<
    Partial<Record<AnalyticsGranularity, readonly GranularityConstraintRule[]>>
  >;
  needsBreakdownMessageKey: TKey;
  currentHourDate?: Date;
}): CoreGranularityOption<AnalyticsGranularity, TKey>[] => {
  const supportedGranularities = metricMeta?.selectableGranularities ?? [];

  const allowedOptions = supportedGranularities.filter((granularity) => {
    // A listed granularity bypasses both the date-range matrix and the
    // breakdown-based handling of None below.
    if (configConstraints?.[granularity] != null) {
      return isGranularityAllowedByConstraints({
        constraints: configConstraints,
        granularity,
        startDate,
        endDate,
      });
    }

    if (granularity === AnalyticsGranularity.None) {
      if (breakdown?.length) {
        // A duration chart needs a non-duration breakdown for a cumulative bar.
        return breakdown.some((dimension) => !isDurationBucketDimension(dimension));
      }
      // Without a breakdown, cumulative shows a single total bar.
      return true;
    }

    const startDateCategory = classifyStartDateCategory(startDate, currentHourDate);
    const overridden = metricMeta?.allowedGranularitiesByStartDateCategory?.[startDateCategory];
    if (overridden) {
      return overridden.includes(granularity);
    }

    const durationCategory = classifyDurationCategory(startDate, endDate);

    switch (startDateCategory) {
      case StartDateCategory.WithinLastHour:
        return LAST_HOUR_GRANULARITIES.includes(granularity);
      case StartDateCategory.WithinLast1Day:
      case StartDateCategory.WithinLast7Days:
        return LAST_WEEK_GRANULARITIES.includes(granularity);
      case StartDateCategory.WithinLast28Days:
      case StartDateCategory.WithinLast365Days:
      case StartDateCategory.OneYearAgo: {
        // For older starts, a short range can still use finer intervals;
        // longer ranges need weekly or monthly points.
        switch (durationCategory) {
          case DurationCategory.LessThanOneHour:
            return granularity === AnalyticsGranularity.OneHour;
          case DurationCategory.LessThanOneDay:
          case DurationCategory.LessThanOneWeek:
            return granularity === AnalyticsGranularity.OneDay;
          case DurationCategory.LessThanOneMonth:
            return SHORT_MONTH_DURATION_GRANULARITIES.includes(granularity);
          case DurationCategory.LessThanOneYear:
            return SUB_YEAR_DURATION_GRANULARITIES.includes(granularity);
          case DurationCategory.GreaterThanOneYear:
          case undefined:
            return MULTI_YEAR_DURATION_GRANULARITIES.includes(granularity);
          default: {
            const exhaustiveDuration: never = durationCategory;
            throw new Error(`Unhandled duration category: ${String(exhaustiveDuration)}`);
          }
        }
      }
      default: {
        const exhaustiveStart: never = startDateCategory;
        throw new Error(`Unhandled date range category: ${String(exhaustiveStart)}`);
      }
    }
  });

  const unavailableConfiguredOptions: CoreGranularityOption<AnalyticsGranularity, TKey>[] =
    supportedGranularities.flatMap((granularity) => {
      const rules = configConstraints?.[granularity];
      if (
        rules == null ||
        rules.length === 0 ||
        isGranularityAllowedByConstraints({
          constraints: configConstraints,
          granularity,
          startDate,
          endDate,
        })
      ) {
        return [];
      }
      return [
        {
          granularity,
          isAllowed: false,
          unavailableReason: { type: 'constraints', rules },
        },
      ];
    });

  const orderedAllowedOptions: CoreGranularityOption<AnalyticsGranularity, TKey>[] = [
    ...allowedOptions,
  ]
    .sort(
      (a, b) => AnalyticsGranularityOrdering.indexOf(a) - AnalyticsGranularityOrdering.indexOf(b),
    )
    .map((granularity) => ({
      granularity,
      isAllowed: true,
    }));

  // Only surface disabled Cumulative when the user can enable it by adding
  // a non-duration breakdown. A metric that never supports it omits it.
  if (
    !allowedOptions.includes(AnalyticsGranularity.None) &&
    supportedGranularities.includes(AnalyticsGranularity.None) &&
    configConstraints?.[AnalyticsGranularity.None] == null
  ) {
    orderedAllowedOptions.push({
      granularity: AnalyticsGranularity.None,
      isAllowed: false,
      messageKey: needsBreakdownMessageKey,
    });
  }

  return [...orderedAllowedOptions, ...unavailableConfiguredOptions].sort(
    (a, b) =>
      AnalyticsGranularityOrdering.indexOf(a.granularity) -
      AnalyticsGranularityOrdering.indexOf(b.granularity),
  );
};

/**
 * Union the metrics' resolved options, retaining disabled constraint reasons
 * and marking intervals that only some metrics allow as partial. Intersect
 * with `configOptions` for pages that explicitly limit granularity choices.
 */
export const getPageGranularityOptionsFromMeta = <TKey = TranslationDescriptor>({
  metricsMeta,
  startDate,
  endDate,
  breakdown,
  isDurationBucketDimension,
  configOptions,
  configConstraints,
  needsBreakdownMessageKey,
  currentHourDate = getCurrentHourDate(),
}: {
  metricsMeta: readonly (
    | Pick<MetricMetadata, 'selectableGranularities' | 'allowedGranularitiesByStartDateCategory'>
    | undefined
  )[];
  startDate: Date;
  endDate: Date;
  breakdown?: readonly string[];
  isDurationBucketDimension: (dimension: string) => boolean;
  configOptions?: readonly AnalyticsGranularity[];
  configConstraints?: Readonly<
    Partial<Record<AnalyticsGranularity, readonly GranularityConstraintRule[]>>
  >;
  needsBreakdownMessageKey: TKey;
  currentHourDate?: Date;
}): CorePageGranularityOption<AnalyticsGranularity, TKey>[] => {
  const perMetricOptions = metricsMeta.map((metricMeta) =>
    getGranularityOptionsForMetricMeta({
      metricMeta,
      startDate,
      endDate,
      breakdown,
      isDurationBucketDimension,
      configConstraints,
      needsBreakdownMessageKey,
      currentHourDate,
    }),
  );

  const unionedGranularities = new Set(
    perMetricOptions.flatMap((options) => options.map(({ granularity }) => granularity)),
  );

  return [...unionedGranularities]
    .filter((granularity) => !configOptions || configOptions.includes(granularity))
    .sort(
      (a, b) => AnalyticsGranularityOrdering.indexOf(a) - AnalyticsGranularityOrdering.indexOf(b),
    )
    .flatMap((granularity): CorePageGranularityOption<AnalyticsGranularity, TKey>[] => {
      const options = perMetricOptions.flatMap((metricOptions) =>
        metricOptions.filter((option) => option.granularity === granularity),
      );
      const allowedMetricCount = options.filter((option) => option.isAllowed).length;
      if (allowedMetricCount > 0) {
        return [
          {
            granularity,
            isAllowed: true,
            ...(allowedMetricCount < metricsMeta.length ? { isPartial: true } : {}),
          },
        ];
      }
      const deniedOption = options.find(
        (
          option,
        ): option is Extract<
          CoreGranularityOption<AnalyticsGranularity, TKey>,
          { isAllowed: false }
        > => !option.isAllowed,
      );
      if (deniedOption) {
        return [
          {
            granularity,
            isAllowed: false,
            ...(deniedOption.unavailableReason
              ? { unavailableReason: deniedOption.unavailableReason }
              : {}),
            ...(deniedOption.messageKey === undefined
              ? {}
              : { messageKey: deniedOption.messageKey }),
          },
        ];
      }
      return [];
    });
};
