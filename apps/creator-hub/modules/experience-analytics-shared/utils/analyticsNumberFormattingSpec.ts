import {
  generateConfiguredNumberFormattingSpec,
  isConfiguredNumericUIMetric,
  type TRAQIV2Metric,
  type RAQIV2MetricUnit,
} from '@rbx/creator-analytics/configured';
import {
  CORE_METRIC_UNIT_DEFAULT_SUFFIX,
  CORE_MAX_REQUIRED_DECIMAL_PRECISION,
  CORE_AGGREGATION_TYPE_DECIMAL_PRECISION,
  generateCoreComputedMetricNumberFormattingSpec,
  type CoreFormattingTextOrDescriptor,
  type CoreNumberFormattingSpec,
} from '@rbx/creator-analytics/core';
import {
  type TranslationKey,
  type TranslationKeyOrFormattedText,
  TranslationKeyOrFormattedTextType,
} from '@modules/analytics-translations/types';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import {
  NumberIcon,
  type NumberContext,
  type TFormattingSpec,
} from '@modules/charts-generic/charts/numberFormatters';
import type ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import { isPureL7SmoothingComputedMetric } from '../chartConfigurator/l7MetricMapping';
import {
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
  isCustomEventsAtomicMetricLike,
  type MetricLike,
} from '../types/ComputedMetric';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import { descriptorToTranslationKey } from './descriptorToTranslationKey';

export const maxRequiredDecimalPrecision = CORE_MAX_REQUIRED_DECIMAL_PRECISION;
export const AGGREGATION_TYPE_DECIMAL_PRECISION = CORE_AGGREGATION_TYPE_DECIMAL_PRECISION;
export const MetricUnitDefaultSuffix: Partial<
  Record<RAQIV2MetricUnit, { defaultSuffix?: TranslationKey; longSuffix?: TranslationKey }>
> = Object.fromEntries(
  Object.entries(CORE_METRIC_UNIT_DEFAULT_SUFFIX).map(([unit, suffix]) => [
    unit,
    {
      defaultSuffix: suffix.defaultSuffix && descriptorToTranslationKey(suffix.defaultSuffix),
      longSuffix: suffix.longSuffix && descriptorToTranslationKey(suffix.longSuffix),
    },
  ]),
);
const toAppAffix = (
  affix?: CoreFormattingTextOrDescriptor,
): TranslationKeyOrFormattedText | undefined =>
  affix &&
  (affix.type === 'key'
    ? {
        type: TranslationKeyOrFormattedTextType.PredefinedTranslationKey,
        key: descriptorToTranslationKey(affix.key),
      }
    : {
        type: TranslationKeyOrFormattedTextType.DynamicFormattedText,
        text: brandUntranslatableText(affix.text),
      });
export type TNumberContextMetadata = {
  chartSpec: Pick<RAQIV2ChartSpec, 'filter'> | null;
  inRoundedComparisonChipContext?: boolean;
  chartSummaryType?: ChartSummaryType;
};

export type TAnalyticsNumberFormatterArgs = {
  metric: MetricLike<TRAQIV2Metric>;
  context: NumberContext;
  numberContextMetadata?: TNumberContextMetadata;
};

const toAppSpec = (spec: CoreNumberFormattingSpec): TFormattingSpec => ({
  abbreviate: spec.abbreviate,
  numberFormatOptions: spec.numberFormatOptions,
  prefix: toAppAffix(spec.prefix),
  suffix: toAppAffix(spec.suffix),
  icon: spec.icon && NumberIcon.Robux,
  scalingFactor: spec.scalingFactor,
  ...(spec.byteUnits && { byteUnits: spec.byteUnits }),
});

export const generateAnalyticsNumberFormattingSpec = ({
  metric,
  context,
  numberContextMetadata,
}: TAnalyticsNumberFormatterArgs): TFormattingSpec => {
  const chartSummaryType = numberContextMetadata?.chartSummaryType;
  if (isComputedMetric(metric) && isPureL7SmoothingComputedMetric(metric)) {
    // Smoothing preserves the source's units, currency icon and precision.
    return generateAnalyticsNumberFormattingSpec({
      metric: metric.sources[0].metric,
      context,
      numberContextMetadata,
    });
  }
  if (isComputedMetric(metric)) {
    return toAppSpec(generateCoreComputedMetricNumberFormattingSpec(context, chartSummaryType));
  }
  const displayMetric = getUIMetricFromAtomicMetricLike(metric);
  if (!isConfiguredNumericUIMetric(displayMetric)) {
    throw new Error(`Metric ${displayMetric} is not a numeric metric`);
  }
  return toAppSpec(
    generateConfiguredNumberFormattingSpec({
      metric: displayMetric,
      context,
      chartSummaryType,
      atomicAggregationType: isCustomEventsAtomicMetricLike(metric)
        ? metric.aggregationType
        : undefined,
      filter: numberContextMetadata?.chartSpec?.filter,
      isLuobu: process.env.buildTarget === 'luobu',
    }),
  );
};
