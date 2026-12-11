import { NumberFormatter } from '@rbx/core';
import {
  AnalyticsSpecialNumberFormatting,
  CoreChartSummaryType,
  type TranslationDescriptor,
  type MetricMetadata,
} from '../types/metadata';
import {
  AnalyticsFallbackValue,
  AnalyticsMetricUnit,
  AnalyticsMetricValueType,
} from '../types/protocol';
import { normalizeIntlLocale } from '../utils/normalizeIntlLocale';
const ANALYTICS_NAMESPACE = 'CreatorDashboard.Analytics';

const LARGE_VALUE_SCIENTIFIC_NOTATION_THRESHOLD = 1e12;
const ABBREVIATION_SUFFIX_THRESHOLD = 1000;
const SCIENTIFIC_NOTATION_FRACTION_DIGITS = 2;
const SMALL_VALUE_SCIENTIFIC_NOTATION_THRESHOLD = 1e-3;
const SMALL_VALUE_MAX_SIGNIFICANT_DIGITS = 3;
const NON_FINITE_PLACEHOLDER = '--';

export const CORE_MAX_REQUIRED_DECIMAL_PRECISION = 3;
export const CORE_AGGREGATION_TYPE_DECIMAL_PRECISION = 2;

const INTEGER_AGGREGATION_TYPES: ReadonlySet<string> = new Set(['Count', 'CountUser']);

export const CoreInfinityCharacter = '∞';

const FALLBACK_NO_DATA_SERIES_VALUE_CONFIG: Readonly<
  Record<AnalyticsFallbackValue, string | number>
> = {
  [AnalyticsFallbackValue.Invalid]: 'N/A',
  [AnalyticsFallbackValue.NA]: 'N/A',
  [AnalyticsFallbackValue.Zero]: 0,
};

export const getCoreFallbackNoDataSeriesValue = (
  noDataFallback: AnalyticsFallbackValue,
): string | number => FALLBACK_NO_DATA_SERIES_VALUE_CONFIG[noDataFallback];

export const CoreNumberContext = {
  DataPoint: 'DataPoint',
  TableDataPoint: 'TableDataPoint',
  ChartSummary: 'ChartSummary',
  TabSummary: 'TabSummary',
  CardSummary: 'CardSummary',
  TableSummary: 'TableSummary',
  AchievementHeader: 'AchievementHeader',
} as const;
export type CoreNumberContext = (typeof CoreNumberContext)[keyof typeof CoreNumberContext];

export const CoreNumberIcon = {
  Robux: 'Robux',
} as const;
export type CoreNumberIcon = (typeof CoreNumberIcon)[keyof typeof CoreNumberIcon];

export const CoreNumberVerbosity = {
  None: 'none',
  ShortSuffix: 'shortSuffix',
  LongSuffix: 'longSuffix',
  Abbreviate: 'abbreviate',
} as const;
export type CoreNumberVerbosity = (typeof CoreNumberVerbosity)[keyof typeof CoreNumberVerbosity];

export const CoreNumberFormatterDynamicOverride = {
  ForceTwoDecimalDigitsWhenAverageUnder100: 'ForceTwoDecimalDigitsWhenAverageUnder100',
  PreserveSmallValuesWithSignificantDigits: 'PreserveSmallValuesWithSignificantDigits',
} as const;
export type CoreNumberFormatterDynamicOverride =
  (typeof CoreNumberFormatterDynamicOverride)[keyof typeof CoreNumberFormatterDynamicOverride];

export type CoreFormattingTextOrDescriptor =
  | { readonly type: 'key'; readonly key: TranslationDescriptor }
  | { readonly type: 'text'; readonly text: string };

export type CoreNumberFormattingSpec = {
  readonly abbreviate: boolean;
  readonly prefix?: CoreFormattingTextOrDescriptor;
  readonly suffix?: CoreFormattingTextOrDescriptor;
  readonly numberFormatOptions: Intl.NumberFormatOptions;
  readonly icon?: CoreNumberIcon;
  readonly dynamicOverrides?: readonly CoreNumberFormatterDynamicOverride[];
  readonly scalingFactor?: number;
};

export const percentageCoreFormattingSpec: CoreNumberFormattingSpec = {
  abbreviate: false,
  numberFormatOptions: {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
};

export const roughPercentageCoreFormattingSpec: CoreNumberFormattingSpec = {
  abbreviate: false,
  numberFormatOptions: {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  },
};

export const CORE_METRIC_UNIT_DEFAULT_SUFFIX: Readonly<
  Partial<
    Record<
      AnalyticsMetricUnit,
      {
        readonly defaultSuffix?: TranslationDescriptor;
        readonly longSuffix?: TranslationDescriptor;
      }
    >
  >
> = {
  [AnalyticsMetricUnit.Bytes]: {
    defaultSuffix: { key: 'Label.BytesSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Days]: {
    defaultSuffix: { key: 'Label.DaysSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Gigabytes]: {
    defaultSuffix: { key: 'Label.GigabytesSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Hours]: {
    defaultSuffix: { key: 'Label.HoursSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Kilobytes]: {
    defaultSuffix: { key: 'Label.KilobytesSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Megabytes]: {
    defaultSuffix: { key: 'Label.MegabytesSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Milliseconds]: {
    defaultSuffix: { key: 'Label.MillisecondsSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Minutes]: {
    defaultSuffix: { key: 'Label.MinsSuffix', namespace: ANALYTICS_NAMESPACE },
    longSuffix: { key: 'Label.MinutesSuffix', namespace: ANALYTICS_NAMESPACE },
  },
  [AnalyticsMetricUnit.Seconds]: {
    defaultSuffix: { key: 'Label.SecondsSuffix', namespace: ANALYTICS_NAMESPACE },
  },
};

const METRIC_UNIT_NUMBER_FORMATTER_OVERRIDE: Readonly<
  Partial<Record<AnalyticsMetricUnit, Intl.NumberFormatOptions>>
> = {
  [AnalyticsMetricUnit.Usd]: {
    currency: 'USD',
    style: 'currency',
  },
  [AnalyticsMetricUnit.Percentage01]: {
    style: 'percent',
  },
  [AnalyticsMetricUnit.Percentage0100]: {
    style: 'percent',
  },
};

export const formatAbbreviatedCoreNumber = (value: number, locale: string): string => {
  if (!Number.isFinite(value)) {
    return NON_FINITE_PLACEHOLDER;
  }

  const localizedNumberFormatter = new NumberFormatter(normalizeIntlLocale(locale), '');
  // Legacy summary labels keep one decimal for K/M/B/T, but none for unscaled integers.
  let quotient = value;
  let abbreviation = '';
  if (value >= 1_000_000_000_000) {
    abbreviation = 'T';
    quotient = value / 1_000_000_000_000;
  } else if (value >= 1_000_000_000) {
    abbreviation = 'B';
    quotient = value / 1_000_000_000;
  } else if (value >= 1_000_000) {
    abbreviation = 'M';
    quotient = value / 1_000_000;
  } else if (value >= ABBREVIATION_SUFFIX_THRESHOLD) {
    abbreviation = 'K';
    quotient = value / ABBREVIATION_SUFFIX_THRESHOLD;
  }

  return `${localizedNumberFormatter.getCustomNumber(quotient, {
    style: 'decimal',
    minimumFractionDigits: abbreviation === '' ? 0 : 1,
    maximumFractionDigits: 1,
  })}${abbreviation}`;
};

export const shouldFallBackToSmallValueScientificNotation = (
  value: number,
  numberFormatOptions: Intl.NumberFormatOptions,
  effectiveMaxFractionDigits: number | undefined,
): boolean => {
  if (!Number.isFinite(value) || value === 0) {
    return false;
  }

  const { style, notation, minimumSignificantDigits, maximumSignificantDigits } =
    numberFormatOptions;
  if (style === 'percent' || style === 'currency') {
    return false;
  }

  if (notation === 'scientific' || notation === 'engineering') {
    return false;
  }

  if (minimumSignificantDigits != null || maximumSignificantDigits != null) {
    return Math.abs(value) < SMALL_VALUE_SCIENTIFIC_NOTATION_THRESHOLD;
  }

  if (effectiveMaxFractionDigits == null || effectiveMaxFractionDigits === 0) {
    return false;
  }

  const absValue = Math.abs(value);
  if (absValue >= 1) {
    return false;
  }

  if (absValue < SMALL_VALUE_SCIENTIFIC_NOTATION_THRESHOLD) {
    return true;
  }

  // If rounding hides the meaningful digits, use scientific notation instead of a misleading zero.
  const leadingFractionZeroCount = Math.max(0, Math.ceil(-Math.log10(absValue)) - 1);
  const visibleSignificantDigits = effectiveMaxFractionDigits - leadingFractionZeroCount;
  return visibleSignificantDigits < SMALL_VALUE_MAX_SIGNIFICANT_DIGITS;
};

// Prefer unit/context rules. Value-dependent overrides make identical metrics look inconsistent.
const applyDynamicOverride = (
  accSpec: CoreNumberFormattingSpec,
  override: CoreNumberFormatterDynamicOverride,
  value: number,
): CoreNumberFormattingSpec => {
  switch (override) {
    case CoreNumberFormatterDynamicOverride.ForceTwoDecimalDigitsWhenAverageUnder100: {
      if (value < 100) {
        return {
          ...accSpec,
          numberFormatOptions: {
            ...accSpec.numberFormatOptions,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          },
        };
      }
      return accSpec;
    }
    case CoreNumberFormatterDynamicOverride.PreserveSmallValuesWithSignificantDigits: {
      const absValue = Math.abs(value);
      const maxFractionDigits = accSpec.numberFormatOptions.maximumFractionDigits;
      if (absValue === 0 || maxFractionDigits == null) {
        return accSpec;
      }

      const roundingThreshold = 10 ** -maxFractionDigits;
      if (absValue >= roundingThreshold) {
        return accSpec;
      }

      const {
        minimumFractionDigits: _minFractionDigits,
        maximumFractionDigits: _maxFractionDigits,
        ...restOptions
      } = accSpec.numberFormatOptions;

      return {
        ...accSpec,
        numberFormatOptions: {
          ...restOptions,
          minimumSignificantDigits: 2,
          maximumSignificantDigits: 3,
        },
      };
    }
    default: {
      const exhaustiveCheck: never = override;
      throw new Error(`Unsupported dynamic override: ${String(exhaustiveCheck)}`);
    }
  }
};

const resolveFormattingAffix = (
  affix: CoreFormattingTextOrDescriptor,
  translate: (descriptor: TranslationDescriptor) => string,
): string => (affix.type === 'key' ? translate(affix.key) : affix.text);

export const formatCoreNumberWithSpec = (
  value: number,
  baseSpec: CoreNumberFormattingSpec,
  translationDependencies: {
    readonly locale: string;
    readonly translate: (descriptor: TranslationDescriptor) => string;
  },
): string => {
  if (!Number.isFinite(value)) {
    return NON_FINITE_PLACEHOLDER;
  }

  const { dynamicOverrides, scalingFactor } = baseSpec;
  const scaledValue = scalingFactor ? value * scalingFactor : value;
  const spec =
    dynamicOverrides?.reduce(
      (accSpec: CoreNumberFormattingSpec, override) =>
        applyDynamicOverride(accSpec, override, scaledValue),
      baseSpec,
    ) ?? baseSpec;

  const { abbreviate, prefix, suffix, numberFormatOptions } = spec;
  const { locale, translate } = translationDependencies;
  const prefixText = prefix ? resolveFormattingAffix(prefix, translate) : '';
  const suffixText = suffix ? ` ${resolveFormattingAffix(suffix, translate)}` : '';

  const isIntegerSpec =
    numberFormatOptions.maximumFractionDigits === 0 &&
    (numberFormatOptions.minimumFractionDigits ?? 0) === 0;
  const shouldUseAbbreviatedNumber =
    abbreviate && !(isIntegerSpec && Math.abs(scaledValue) < ABBREVIATION_SUFFIX_THRESHOLD);
  const effectiveMaxFractionDigits = shouldUseAbbreviatedNumber
    ? 1
    : numberFormatOptions.maximumFractionDigits;
  const useSmallValueScientificFallback = shouldFallBackToSmallValueScientificNotation(
    scaledValue,
    numberFormatOptions,
    effectiveMaxFractionDigits,
  );

  if (shouldUseAbbreviatedNumber && !useSmallValueScientificFallback) {
    const abbreviatedNumber = formatAbbreviatedCoreNumber(scaledValue, locale);
    return `${prefixText}${abbreviatedNumber}${suffixText}`;
  }

  let effectiveNumberFormatOptions: Intl.NumberFormatOptions = { ...numberFormatOptions };
  if (Math.abs(scaledValue) >= LARGE_VALUE_SCIENTIFIC_NOTATION_THRESHOLD) {
    effectiveNumberFormatOptions.notation = 'scientific';
    effectiveNumberFormatOptions.maximumFractionDigits = SCIENTIFIC_NOTATION_FRACTION_DIGITS;
    effectiveNumberFormatOptions.minimumFractionDigits = SCIENTIFIC_NOTATION_FRACTION_DIGITS;
  } else if (useSmallValueScientificFallback) {
    const {
      minimumFractionDigits: _minFractionDigits,
      maximumFractionDigits: _maxFractionDigits,
      ...specWithoutFractionDigits
    } = effectiveNumberFormatOptions;
    const isTinyValue = Math.abs(scaledValue) < SMALL_VALUE_SCIENTIFIC_NOTATION_THRESHOLD;
    effectiveNumberFormatOptions = {
      ...specWithoutFractionDigits,
      ...(isTinyValue ? { notation: 'scientific' as const } : {}),
      maximumSignificantDigits: SMALL_VALUE_MAX_SIGNIFICANT_DIGITS,
    };
  }

  const localizedNumberFormatter = new NumberFormatter(normalizeIntlLocale(locale), '');
  const rawNumber = localizedNumberFormatter
    .getCustomNumber(scaledValue, effectiveNumberFormatOptions)
    .toString();

  return `${prefixText}${rawNumber}${suffixText}`;
};

export const getCoreMetricVerbosity = (
  metricMeta: Pick<MetricMetadata, 'id' | 'valueType' | 'unit'>,
  numberContext: CoreNumberContext,
): CoreNumberVerbosity => {
  if (metricMeta.valueType !== AnalyticsMetricValueType.Numeric) {
    throw new Error(`Metric ${metricMeta.id} is not a numeric metric`);
  }
  const { unit } = metricMeta;
  if (unit === AnalyticsMetricUnit.Percentage01 || unit === AnalyticsMetricUnit.Percentage0100) {
    return CoreNumberVerbosity.None;
  }

  switch (numberContext) {
    case CoreNumberContext.DataPoint:
      return CoreNumberVerbosity.None;
    case CoreNumberContext.TableDataPoint: {
      if (
        unit === AnalyticsMetricUnit.Hours ||
        unit === AnalyticsMetricUnit.Minutes ||
        unit === AnalyticsMetricUnit.Seconds
      ) {
        return CoreNumberVerbosity.ShortSuffix;
      }
      return CoreNumberVerbosity.None;
    }
    case CoreNumberContext.ChartSummary: {
      if (unit === AnalyticsMetricUnit.Minutes || unit === AnalyticsMetricUnit.Number) {
        return CoreNumberVerbosity.ShortSuffix;
      }
      return CoreNumberVerbosity.LongSuffix;
    }
    case CoreNumberContext.TabSummary:
      return CoreNumberVerbosity.ShortSuffix;
    case CoreNumberContext.CardSummary:
    case CoreNumberContext.TableSummary: {
      if (
        unit === AnalyticsMetricUnit.Hours ||
        unit === AnalyticsMetricUnit.Minutes ||
        unit === AnalyticsMetricUnit.Seconds ||
        unit === AnalyticsMetricUnit.Gigabytes
      ) {
        return CoreNumberVerbosity.ShortSuffix;
      }
      return CoreNumberVerbosity.Abbreviate;
    }
    case CoreNumberContext.AchievementHeader:
      return CoreNumberVerbosity.None;
    default: {
      const exhaustiveCheck: never = numberContext;
      throw new Error(`Unsupported context: ${String(exhaustiveCheck)}`);
    }
  }
};

export const getCoreComputedMetricVerbosity = (
  numberContext: CoreNumberContext,
): CoreNumberVerbosity => {
  switch (numberContext) {
    case CoreNumberContext.CardSummary:
    case CoreNumberContext.TableSummary:
      return CoreNumberVerbosity.Abbreviate;
    case CoreNumberContext.DataPoint:
    case CoreNumberContext.TableDataPoint:
    case CoreNumberContext.ChartSummary:
    case CoreNumberContext.TabSummary:
    case CoreNumberContext.AchievementHeader:
      return CoreNumberVerbosity.None;
    default: {
      const exhaustiveCheck: never = numberContext;
      throw new Error(`Unsupported context: ${String(exhaustiveCheck)}`);
    }
  }
};

const getChartSummaryOverrideFormattingSpec = (
  summaryType: CoreChartSummaryType,
): CoreNumberFormattingSpec | undefined => {
  switch (summaryType) {
    case CoreChartSummaryType.QuotaPercentageUsage:
    case CoreChartSummaryType.GrowthRate:
      return percentageCoreFormattingSpec;
    case CoreChartSummaryType.Average:
    case CoreChartSummaryType.Total:
    case CoreChartSummaryType.TotalAbsoluteValue:
    case CoreChartSummaryType.SinglePoint:
    case CoreChartSummaryType.TopBreakdown:
    case CoreChartSummaryType.LastValue:
      return undefined;
    default: {
      const exhaustiveCheck: never = summaryType;
      throw new Error(`Unsupported summary type: ${String(exhaustiveCheck)}`);
    }
  }
};

const getCoreSuffix = (
  metricMeta: Pick<MetricMetadata, 'unit' | 'suffix'>,
  verbosity: CoreNumberVerbosity,
): CoreFormattingTextOrDescriptor | undefined => {
  if (verbosity === CoreNumberVerbosity.ShortSuffix) {
    const suffix =
      metricMeta.suffix?.short ?? CORE_METRIC_UNIT_DEFAULT_SUFFIX[metricMeta.unit]?.defaultSuffix;
    return suffix ? { type: 'key', key: suffix } : undefined;
  }
  if (verbosity === CoreNumberVerbosity.LongSuffix) {
    const suffix =
      metricMeta.suffix?.long ??
      CORE_METRIC_UNIT_DEFAULT_SUFFIX[metricMeta.unit]?.longSuffix ??
      metricMeta.suffix?.short ??
      CORE_METRIC_UNIT_DEFAULT_SUFFIX[metricMeta.unit]?.defaultSuffix;
    return suffix ? { type: 'key', key: suffix } : undefined;
  }
  return undefined;
};

const getAggregationAwareDecimalPrecision = (
  metricMeta: Pick<MetricMetadata, 'apiMapping' | 'decimalPrecision'>,
  atomicAggregationType: string | undefined,
  filter: readonly { readonly dimension: string; readonly values: readonly string[] }[] | undefined,
): number => {
  if (metricMeta.apiMapping.kind !== 'aggregationFanout') {
    return metricMeta.decimalPrecision;
  }

  const fanoutDimension = metricMeta.apiMapping.dimension;
  const filterAggregationType = (() => {
    const aggFilter = filter?.find((entry) => entry.dimension === fanoutDimension);
    if (!aggFilter || aggFilter.values.length !== 1) {
      return undefined;
    }
    return aggFilter.values[0];
  })();

  const aggregationType = atomicAggregationType ?? filterAggregationType;
  if (!aggregationType || INTEGER_AGGREGATION_TYPES.has(aggregationType)) {
    return metricMeta.decimalPrecision;
  }

  return Math.max(metricMeta.decimalPrecision, CORE_AGGREGATION_TYPE_DECIMAL_PRECISION);
};

export type GenerateCoreMetricNumberFormattingSpecArgs = {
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
  readonly context: CoreNumberContext;
  readonly chartSummaryType?: CoreChartSummaryType;
  readonly filter?: readonly { readonly dimension: string; readonly values: readonly string[] }[];
  readonly atomicAggregationType?: string;
  readonly isLuobu?: boolean;
};

export const generateCoreMetricNumberFormattingSpec = ({
  metricMeta,
  context,
  chartSummaryType,
  filter,
  atomicAggregationType,
  isLuobu = false,
}: GenerateCoreMetricNumberFormattingSpecArgs): CoreNumberFormattingSpec => {
  if (context === CoreNumberContext.ChartSummary && chartSummaryType) {
    const override = getChartSummaryOverrideFormattingSpec(chartSummaryType);
    if (override) {
      return override;
    }
  }

  const verbosity = getCoreMetricVerbosity(metricMeta, context);
  const { unit, specialNumberFormatting } = metricMeta;

  const decimalPrecision = getAggregationAwareDecimalPrecision(
    metricMeta,
    atomicAggregationType,
    filter,
  );

  const numberFormatOptions: Intl.NumberFormatOptions = {
    minimumFractionDigits: Math.min(decimalPrecision, CORE_MAX_REQUIRED_DECIMAL_PRECISION),
    maximumFractionDigits: decimalPrecision,
    ...METRIC_UNIT_NUMBER_FORMATTER_OVERRIDE[unit],
  };

  const prefix: CoreFormattingTextOrDescriptor | undefined =
    isLuobu && unit === AnalyticsMetricUnit.Robux ? { type: 'text', text: '¥' } : undefined;

  let suffix = getCoreSuffix(metricMeta, verbosity);
  if (specialNumberFormatting === AnalyticsSpecialNumberFormatting.InExperienceCurrency) {
    const currencyValues = filter?.find((entry) => entry.dimension === 'CurrencyType')?.values;
    const currencyName = currencyValues?.length === 1 ? (currencyValues[0] ?? '') : '';
    if (
      verbosity === CoreNumberVerbosity.ShortSuffix ||
      verbosity === CoreNumberVerbosity.LongSuffix
    ) {
      suffix = { type: 'text', text: currencyName };
    } else {
      suffix = undefined;
    }
  }

  const icon = !isLuobu && unit === AnalyticsMetricUnit.Robux ? CoreNumberIcon.Robux : undefined;
  const scalingFactor = unit === AnalyticsMetricUnit.Percentage0100 ? 0.01 : undefined;

  return {
    abbreviate: verbosity === CoreNumberVerbosity.Abbreviate,
    prefix,
    suffix,
    numberFormatOptions,
    icon,
    scalingFactor,
  };
};

export const generateCoreComputedMetricNumberFormattingSpec = (
  context: CoreNumberContext,
  chartSummaryType?: CoreChartSummaryType,
): CoreNumberFormattingSpec => {
  if (context === CoreNumberContext.ChartSummary && chartSummaryType) {
    const override = getChartSummaryOverrideFormattingSpec(chartSummaryType);
    if (override) {
      return override;
    }
  }
  const verbosity = getCoreComputedMetricVerbosity(context);
  return {
    abbreviate: verbosity === CoreNumberVerbosity.Abbreviate,
    numberFormatOptions: {
      minimumFractionDigits: 0,
      maximumFractionDigits: CORE_MAX_REQUIRED_DECIMAL_PRECISION,
    },
  };
};

export const formatCoreMetricNumber = (
  value: number,
  args: GenerateCoreMetricNumberFormattingSpecArgs,
  translationDependencies: {
    readonly locale: string;
    readonly translate: (descriptor: TranslationDescriptor) => string;
  },
): string =>
  formatCoreNumberWithSpec(
    value,
    generateCoreMetricNumberFormattingSpec(args),
    translationDependencies,
  );
