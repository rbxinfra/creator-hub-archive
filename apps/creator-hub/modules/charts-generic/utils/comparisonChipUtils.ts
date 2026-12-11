import {
  getComparisonTimeRange as getCoreComparisonTimeRange,
  getCoreComparisonChipSpec,
  getCoreComparisonChipTooltip,
} from '@rbx/creator-analytics/core';
import type { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type {
  FormattedText,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import { toCoreTranslate } from '@modules/experience-analytics-shared/utils/descriptorToTranslationKey';
import type { ComparisonChipSpec } from '../charts/ComparisonChip';
import type { TNumberContextMetadata } from '../charts/numberFormatters';

export const getComparisonChipTooltip = ({
  translate,
  locale,
  startDate,
  endDate,
  comparisonStartDate,
  comparisonEndDate,
}: {
  translate: TranslationKeyToFormattedText;
  locale: string;
  startDate: Date;
  endDate?: Date;
  comparisonStartDate: Date;
  comparisonEndDate?: Date;
}): FormattedText =>
  brandUntranslatableText(
    getCoreComparisonChipTooltip({
      locale,
      translate: toCoreTranslate(translate),
      startDate,
      endDate,
      comparisonStartDate,
      comparisonEndDate,
    }),
  );

export enum comparisonTimeRangeOffset {
  useOffsetForInclusiveDateRange = 'useOffsetForInclusiveDateRange',
  disableOffsetForExclusiveDateRange = 'disableOffsetForExclusiveDateRange',
}

export const getComparisonTimeRange = (
  startDate: Date,
  endDate: Date,
  granularity: RAQIV2MetricGranularity,
  offsetForInclusiveDateRange?: comparisonTimeRangeOffset,
): { comparisonStartDate: Date; comparisonEndDate: Date } =>
  getCoreComparisonTimeRange(startDate, endDate, granularity, offsetForInclusiveDateRange);

export const getComparisonChipSpec = ({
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
  isPositiveGood: boolean;
  current: number | null;
  previous: number | null;
  tooltip?: FormattedText;
  hasBackground?: boolean;
  useWarningBackgroundWhenNotGood?: boolean;
  numberContextMetadata?: TNumberContextMetadata;
  dimmedLabel?: boolean;
  maximumDecimals?: number;
  allowZeroCurrent?: boolean;
}): ComparisonChipSpec | undefined => {
  const coreSpec = getCoreComparisonChipSpec({
    isPositiveGood,
    current,
    previous,
    tooltip,
    hasBackground,
    useWarningBackgroundWhenNotGood,
    numberContextMetadata,
    dimmedLabel,
    maximumDecimals,
    allowZeroCurrent,
  });
  if (!coreSpec) {
    return undefined;
  }
  return {
    ...coreSpec,
    tooltip,
    numberContextMetadata,
  };
};
