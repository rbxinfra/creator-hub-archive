import type { AnalyticsFallbackValue } from '@rbx/creator-analytics/core';
import {
  CoreInfinityCharacter,
  formatCoreNumberWithSpec,
  getCoreFallbackNoDataSeriesValue,
} from '@rbx/creator-analytics/core';
import type { Locale } from '@rbx/intl';
import type {
  FormattedText,
  TranslationKeyOrFormattedText,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import { TranslationKeyOrFormattedTextType } from '@modules/analytics-translations/types';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import type RAQIV2ChartSpec from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import getByteUnitLabels from './getByteUnitLabels';

const NON_FINITE_PLACEHOLDER = brandUntranslatableText('--');

export const InfinityCharacter = CoreInfinityCharacter;

export const getFallbackNoDataSeriesValue = (
  noDataFallback: AnalyticsFallbackValue,
): string | number => getCoreFallbackNoDataSeriesValue(noDataFallback);

export enum NumberContext {
  DataPoint = 'DataPoint',
  TableDataPoint = 'TableDataPoint',
  ChartSummary = 'ChartSummary',
  TabSummary = 'TabSummary',
  CardSummary = 'CardSummary',
  TableSummary = 'TableSummary',
  AchievementHeader = 'AchievementHeader',
}

export type TNumberContextMetadata = {
  chartSpec: Pick<RAQIV2ChartSpec, 'filter'> | null;
  inRoundedComparisonChipContext?: boolean;
};

export enum NumberIcon {
  Robux = 'Robux',
}

export enum NumberFormatterSpecDynamicOverrides {
  ForceTwoDecimalDigitsWhenAverageUnder100 = 'ForceTwoDecimalDigitsWhenAverageUnder100',
  PreserveSmallValuesWithSignificantDigits = 'PreserveSmallValuesWithSignificantDigits',
}

export type TFormattingSpec = {
  abbreviate: boolean;
  prefix?: TranslationKeyOrFormattedText;
  suffix?: TranslationKeyOrFormattedText;
  numberFormatOptions: Intl.NumberFormatOptions;
  icon?: NumberIcon;
  dynamicOverrides?: NumberFormatterSpecDynamicOverrides[];
  scalingFactor?: number;
  /** Render as a byte size with its own unit (`1.5 GB`); see `CoreNumberFormattingSpec`. */
  byteUnits?: boolean;
};

const translateIfKey = (
  key: TranslationKeyOrFormattedText,
  translate: TranslationKeyToFormattedText,
): string =>
  key.type === TranslationKeyOrFormattedTextType.PredefinedTranslationKey
    ? translate(key.key)
    : key.text;

const noopCoreTranslate = (): string => '';

export const formatNumberWithSpec = (
  value: number,
  baseSpec: TFormattingSpec,
  translationDependencies: {
    locale: Locale;
    translate: TranslationKeyToFormattedText;
  },
): FormattedText => {
  if (!Number.isFinite(value)) {
    return NON_FINITE_PLACEHOLDER;
  }

  const { locale, translate } = translationDependencies;
  const formatted = formatCoreNumberWithSpec(
    value,
    {
      abbreviate: baseSpec.abbreviate,
      prefix: baseSpec.prefix
        ? { type: 'text', text: translateIfKey(baseSpec.prefix, translate) }
        : undefined,
      suffix: baseSpec.suffix
        ? { type: 'text', text: translateIfKey(baseSpec.suffix, translate) }
        : undefined,
      numberFormatOptions: baseSpec.numberFormatOptions,
      icon: baseSpec.icon,
      dynamicOverrides: baseSpec.dynamicOverrides,
      scalingFactor: baseSpec.scalingFactor,
      byteUnits: baseSpec.byteUnits,
      byteUnitLabels: baseSpec.byteUnits ? getByteUnitLabels(translate) : undefined,
    },
    {
      locale,
      translate: noopCoreTranslate,
    },
  );

  return brandUntranslatableText(formatted);
};
