import type { AxisType, ComparisonChipProps, YAxisConfig } from '@rbx/analytics-ui';
import { SeriesDataTypes, XAxisGranularity } from '@rbx/analytics-ui';
import { DataStatus as AnalyticsDataStatus } from '@rbx/client-analytics-query-gateway/v1';
import type { TranslationDescriptor, MetricMetadata } from '../types/metadata';
import { AnalyticsGranularity } from '../types/protocol';
import { millisecondsInInterval } from '../utils/comparisonRange';
import { normalizeIntlLocale } from '../utils/normalizeIntlLocale';
import {
  CoreNumberContext,
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  generateCoreComputedMetricNumberFormattingSpec,
  roughPercentageCoreFormattingSpec,
  type CoreNumberFormattingSpec,
} from './numberFormatters';

const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';

export type CoreDataStatusZone<TTime extends number = number> = {
  start: TTime;
  end: TTime;
  status: AnalyticsDataStatus;
};

export const normalizeCoreDataStatus = (
  status: AnalyticsDataStatus | undefined | null,
): AnalyticsDataStatus =>
  status === AnalyticsDataStatus.Valid ||
  status === AnalyticsDataStatus.Invalid ||
  status === undefined ||
  status === null
    ? AnalyticsDataStatus.Valid
    : status;

export const buildCoreDataStatusZones = <TTime extends number>(
  points: ReadonlyArray<readonly [TTime, AnalyticsDataStatus | undefined | null]>,
): Array<CoreDataStatusZone<TTime>> => {
  const zones: Array<CoreDataStatusZone<TTime>> = [];
  for (const [time, givenStatus] of points) {
    const status = normalizeCoreDataStatus(givenStatus);
    const currentZone = zones.at(-1);
    if (currentZone?.status === status) {
      currentZone.end = time;
    } else {
      zones.push({ start: time, end: time, status });
    }
  }
  return zones.filter((zone) => zone.status !== AnalyticsDataStatus.Valid);
};

export const convertCoreDataStatusToChartSeriesType = (
  status: AnalyticsDataStatus,
): SeriesDataTypes => {
  switch (status) {
    case AnalyticsDataStatus.Valid:
    case AnalyticsDataStatus.Invalid:
      return SeriesDataTypes.Normal;
    case AnalyticsDataStatus.Projected:
    case AnalyticsDataStatus.InProgress:
    case AnalyticsDataStatus.NotMeaningful:
      return SeriesDataTypes.Projection;
    case AnalyticsDataStatus.Incomplete:
      return SeriesDataTypes.Incomplete;
    case AnalyticsDataStatus.NotStatisticallySignificant:
    case AnalyticsDataStatus.InsufficientSampleSize:
      return SeriesDataTypes.Noise;
    default: {
      const exhaustiveCheck: never = status;
      throw new Error(`Unhandled AnalyticsDataStatus: ${String(exhaustiveCheck)}`);
    }
  }
};

export const priorCoreTimestamp = (cur: number, granularity: AnalyticsGranularity): number => {
  switch (granularity) {
    case AnalyticsGranularity.OneMonth: {
      // Monthly buckets are calendar-aligned and do not have a fixed duration.
      const curDay = new Date(cur);
      curDay.setUTCMonth(curDay.getUTCMonth() - 1);
      return curDay.getTime();
    }
    case AnalyticsGranularity.OneWeek:
    case AnalyticsGranularity.OneDay:
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneMinute:
    case AnalyticsGranularity.None:
      return cur - millisecondsInInterval(granularity);
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

export const priorCoreDate = (cur: Date, granularity: AnalyticsGranularity): Date => {
  if (granularity === AnalyticsGranularity.OneMonth) {
    const result = new Date(cur);
    result.setUTCMonth(result.getUTCMonth() - 1);
    return result;
  }
  return new Date(cur.getTime() - millisecondsInInterval(granularity));
};

export type CoreComparisonChipSpec<TMeta = unknown> = {
  readonly percentage: number;
  readonly isUp: boolean;
  readonly isGood: boolean;
  readonly tooltip?: string;
  readonly hasBackground?: boolean;
  readonly useWarningBackgroundWhenNotGood?: boolean;
  readonly numberContextMetadata?: TMeta;
  readonly dimmedLabel?: boolean;
  readonly maximumDecimals?: number;
};

export const getCoreComparisonChipTooltip = ({
  translate,
  locale = 'en-US',
  startDate,
  endDate,
  comparisonStartDate,
  comparisonEndDate,
}: {
  readonly translate: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string | number>>,
  ) => string;
  readonly locale?: string;
  readonly startDate: Date;
  readonly endDate?: Date;
  readonly comparisonStartDate: Date;
  readonly comparisonEndDate?: Date;
}): string => {
  const formatter = new Intl.DateTimeFormat(normalizeIntlLocale(locale), {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return translate(
    { key: 'Tooltip.PeriodComparison', namespace: ANALYTICS_NAMESPACE },
    {
      currentPeriod: endDate
        ? `${formatter.format(startDate)} - ${formatter.format(endDate)}`
        : formatter.format(startDate),
      previousPeriod: comparisonEndDate
        ? `${formatter.format(comparisonStartDate)} - ${formatter.format(comparisonEndDate)}`
        : formatter.format(comparisonStartDate),
    },
  );
};

export const getCoreComparisonChipSpec = <TMeta = unknown>({
  isPositiveGood,
  current,
  previous,
  tooltip,
  hasBackground,
  useWarningBackgroundWhenNotGood,
  numberContextMetadata,
  dimmedLabel,
  maximumDecimals,
  allowZeroCurrent = false,
}: {
  readonly isPositiveGood: boolean;
  readonly current: number | null;
  readonly previous: number | null;
  readonly tooltip?: string;
  readonly hasBackground?: boolean;
  readonly useWarningBackgroundWhenNotGood?: boolean;
  readonly numberContextMetadata?: TMeta;
  readonly dimmedLabel?: boolean;
  readonly maximumDecimals?: number;
  /** Backend-weighted zero is a measured value; legacy series may use zero for no data. */
  readonly allowZeroCurrent?: boolean;
}): CoreComparisonChipSpec<TMeta> | undefined => {
  const previousIsMissing = previous == null || Number.isNaN(previous) || previous === 0;
  const currentIsMissing =
    current == null || Number.isNaN(current) || (!allowZeroCurrent && current === 0);
  if (previousIsMissing || currentIsMissing) {
    return undefined;
  }

  const percentage = Math.abs((current - previous) / previous);
  const isUp = current > previous;
  const isGood = isPositiveGood ? isUp : !isUp;

  return {
    percentage,
    isUp,
    isGood,
    tooltip,
    hasBackground,
    numberContextMetadata,
    dimmedLabel,
    maximumDecimals,
    useWarningBackgroundWhenNotGood,
  };
};

const COMPARISON_CHIP_MAX_PERCENTAGE = 10;

const wholePercentageCoreFormattingSpec: CoreNumberFormattingSpec = {
  abbreviate: false,
  numberFormatOptions: {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  },
};

export const toAnalyticsUiComparisonChipProps = (
  chipSpec: CoreComparisonChipSpec<{ readonly inRoundedComparisonChipContext?: boolean }>,
  translationDependencies: {
    readonly locale: string;
    readonly translate: (descriptor: TranslationDescriptor) => string;
  },
): ComparisonChipProps => {
  const { isGood, isUp, percentage, tooltip, numberContextMetadata } = chipSpec;
  const isOverflow = Math.abs(percentage) > COMPARISON_CHIP_MAX_PERCENTAGE;
  const numberToShow = isOverflow ? COMPARISON_CHIP_MAX_PERCENTAGE : percentage;
  const prefix = isOverflow ? (numberToShow > 0 ? '>' : '<') : '';
  const formattingSpec = numberContextMetadata?.inRoundedComparisonChipContext
    ? wholePercentageCoreFormattingSpec
    : roughPercentageCoreFormattingSpec;

  return {
    isGood,
    isUp,
    tooltip,
    formattedLabel: `${prefix}${formatCoreNumberWithSpec(
      numberToShow,
      formattingSpec,
      translationDependencies,
    )}`,
  };
};

export const toCoreXAxisGranularity = (granularity: AnalyticsGranularity): XAxisGranularity => {
  switch (granularity) {
    case AnalyticsGranularity.OneMonth:
      return XAxisGranularity.Month;
    case AnalyticsGranularity.OneWeek:
    case AnalyticsGranularity.OneDay:
    case AnalyticsGranularity.None:
      return XAxisGranularity.Day;
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneMinute:
      return XAxisGranularity.Minute;
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

export const toCoreDatetimeAxisType = (granularity: AnalyticsGranularity): AxisType => ({
  type: 'datetime',
  granularity: toCoreXAxisGranularity(granularity),
});

export const formatCoreTimestampLabel = (
  timestampMs: number,
  granularity: AnalyticsGranularity,
  hostLocale: string,
  useTooltipPrecision = false,
): string => {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) {
    return String(timestampMs);
  }

  const locale = normalizeIntlLocale(hostLocale);
  switch (granularity) {
    case AnalyticsGranularity.OneMonth:
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date);
    case AnalyticsGranularity.OneWeek:
    case AnalyticsGranularity.OneDay:
    case AnalyticsGranularity.None:
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        ...(useTooltipPrecision ? { year: 'numeric' } : {}),
        timeZone: 'UTC',
      }).format(date);
    case AnalyticsGranularity.OneHour:
    case AnalyticsGranularity.HalfHour:
    case AnalyticsGranularity.OneMinute:
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date);
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

export const buildCoreYAxisConfig = ({
  id,
  metricMeta,
  locale,
  translate,
  filter,
  isLuobu = false,
  isFormula = false,
}: {
  readonly id?: string;
  readonly metricMeta: Pick<
    MetricMetadata,
    | 'id'
    | 'apiMapping'
    | 'valueType'
    | 'unit'
    | 'decimalPrecision'
    | 'suffix'
    | 'specialNumberFormatting'
  >;
  readonly locale: string;
  readonly translate: (descriptor: TranslationDescriptor) => string;
  readonly filter?: readonly { readonly dimension: string; readonly values: readonly string[] }[];
  readonly isLuobu?: boolean;
  readonly isFormula?: boolean;
}): YAxisConfig => {
  const dataSpec = isFormula
    ? generateCoreComputedMetricNumberFormattingSpec(CoreNumberContext.DataPoint)
    : generateCoreMetricNumberFormattingSpec({
        metricMeta,
        context: CoreNumberContext.DataPoint,
        filter,
        isLuobu,
      });

  return {
    id,
    decimalPrecision: metricMeta.decimalPrecision,
    // 1024-based byte labels only read round on 1024-based ticks (`512 MB`, not `476.84 MB`).
    ...(dataSpec.byteUnits && { binaryUnitTicks: true }),
    yAxisFormatter: ({ value }) => {
      const numeric = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(numeric)) {
        return '';
      }
      return formatCoreNumberWithSpec(
        numeric,
        {
          ...dataSpec,
          numberFormatOptions: {
            ...dataSpec.numberFormatOptions,
            notation: 'compact',
            maximumSignificantDigits: 3,
            minimumFractionDigits: 0,
          },
        },
        { locale, translate },
      );
    },
  };
};
