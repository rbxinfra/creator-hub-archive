import type { FunctionComponent, ReactElement } from 'react';
import React, { useMemo } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { List, ListItem, ListItemLeadingIcon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ListItemText } from '@rbx/ui';
import type {
  FormattedText,
  TPendingTranslationFunction,
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  translationKey,
  translationKeyWithoutNamespace,
} from '@modules/analytics-translations/wrapperFunctions';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useLocale from '../context/useLocale';
import ChartSummaryType from '../enums/ChartSummaryType';
import { ChartInfoTooltip } from './ChartHeader';
import type { ComparisonChipSpec } from './ComparisonChip';
import ComparisonChip from './ComparisonChip';
import type { TFormattingSpec, TNumberContextMetadata } from './numberFormatters';
import { formatNumberWithSpec, NumberIcon } from './numberFormatters';

export enum SummaryValueType {
  Numeric = 'numeric',
  String = 'string',
}

export const getLabelKeyForSummaryType = (summaryType: ChartSummaryType): TranslationKey | null => {
  switch (summaryType) {
    case ChartSummaryType.Average:
      return translationKey('Label.Average', TranslationNamespace.Analytics);
    case ChartSummaryType.Total:
    case ChartSummaryType.TotalAbsoluteValue:
      return translationKey('Label.TotalSummaryItem', TranslationNamespace.Analytics);
    case ChartSummaryType.QuotaPercentageUsage:
      return translationKey('Label.AverageQuotaUsage', TranslationNamespace.Analytics);
    case ChartSummaryType.LastValue:
      return translationKey('Label.LastValue', TranslationNamespace.Analytics);
    case ChartSummaryType.GrowthRate:
    case ChartSummaryType.SinglePoint:
    case ChartSummaryType.TopBreakdown:
    default:
      return null;
  }
};

type BaseChartSummaryItemSpec = {
  summaryValueType: SummaryValueType;

  summaryType: ChartSummaryType;

  specificLabel?: FormattedText;
  correspondingBreakdowns: readonly RAQIV2BreakdownValue[];
  tooltipKey?: TranslationKey;

  comparisonChipSpec?: ComparisonChipSpec;
  numberContextMetadata?: TNumberContextMetadata;
};

export type NumericChartSummaryItemSpec = BaseChartSummaryItemSpec & {
  summaryValueType: SummaryValueType.Numeric;
  value: number;
  formattingSpec: TFormattingSpec;
  summaryType: Exclude<ChartSummaryType, ChartSummaryType.TopBreakdown>;
  averageLabelGranularity?: RAQIV2MetricGranularity;
  periodSummaryMethod?: 'WEIGHTED_AVERAGE' | 'AVERAGE_OF_DAILY_VALUES';
};

export type StringChartSummaryItemSpec = BaseChartSummaryItemSpec & {
  summaryValueType: SummaryValueType.String;
  summaryType: ChartSummaryType.TopBreakdown;
  value: FormattedText;

  specificLabel: FormattedText;
};

export type ChartSummaryItemSpec = NumericChartSummaryItemSpec | StringChartSummaryItemSpec;

export const isNumericChartSummaryItemSpec = (
  item: ChartSummaryItemSpec,
): item is NumericChartSummaryItemSpec => {
  return item.summaryValueType === SummaryValueType.Numeric;
};

export const filterNumericChartSummaryItemSpecs = (
  items: ChartSummaryItemSpec[],
): NumericChartSummaryItemSpec[] => {
  return items.filter(isNumericChartSummaryItemSpec);
};

const getAverageSummaryLabel = (
  granularity: RAQIV2MetricGranularity | undefined,
  tPendingTranslation: TPendingTranslationFunction | undefined,
): FormattedText | undefined => {
  if (!tPendingTranslation || granularity === undefined) {
    return undefined;
  }

  switch (granularity) {
    case RAQIV2MetricGranularity.OneMinute:
      return tPendingTranslation(
        'Minute-by-minute average over selected period',
        'Label for an average calculated from one-minute data across the selected time range.',
        translationKey('Label.AverageMinuteDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.HalfHour:
      return tPendingTranslation(
        'Half-hourly average over selected period',
        'Label for an average calculated from half-hour data across the selected time range.',
        translationKey('Label.AverageHalfHourlyDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.OneHour:
      return tPendingTranslation(
        'Hourly average over selected period',
        'Label for an average calculated from hourly data across the selected time range.',
        translationKey('Label.AverageHourlyDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.OneDay:
      return tPendingTranslation(
        'Daily average over selected period',
        'Label for an average calculated from daily data across the selected time range.',
        translationKey('Label.AverageDailyDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.OneWeek:
      return tPendingTranslation(
        'Weekly average over selected period',
        'Label for an average calculated from weekly data across the selected time range.',
        translationKey('Label.AverageWeeklyDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.OneMonth:
      return tPendingTranslation(
        'Monthly average over selected period',
        'Label for an average calculated from monthly data across the selected time range.',
        translationKey('Label.AverageMonthlyDataSelectedPeriod', TranslationNamespace.Analytics),
      );
    case RAQIV2MetricGranularity.None:
      return tPendingTranslation(
        'Cumulative over selected period',
        'Label for a cumulative value calculated across the selected time range.',
        translationKey('Label.CumulativeSelectedPeriod', TranslationNamespace.Analytics),
      );
    default: {
      const exhaustiveCheck: never = granularity;
      return exhaustiveCheck;
    }
  }
};

const getLabel = (
  item: ChartSummaryItemSpec,
  translate: TranslationKeyToFormattedText,
): FormattedText | null => {
  const { summaryType, specificLabel } = item;
  const labelKey = getLabelKeyForSummaryType(summaryType);
  return (
    specificLabel ??
    (labelKey ? translate(labelKey) : null) ??
    translate(translationKeyWithoutNamespace('Label.Unknown'))
  );
};

export const getChartSummaryDescription = (
  item: ChartSummaryItemSpec,
  translate: TranslationKeyToFormattedText,
  tPendingTranslation?: TPendingTranslationFunction,
): FormattedText => {
  if (item.summaryValueType === SummaryValueType.String) {
    return item.specificLabel;
  }

  if (
    !item.specificLabel &&
    tPendingTranslation &&
    item.periodSummaryMethod === 'WEIGHTED_AVERAGE'
  ) {
    return tPendingTranslation(
      'Average over selected period',
      'Label for a backend-computed weighted average over the selected time range.',
      translationKey('Label.AverageOverSelectedPeriod', TranslationNamespace.Analytics),
    );
  }
  if (
    !item.specificLabel &&
    tPendingTranslation &&
    item.periodSummaryMethod === 'AVERAGE_OF_DAILY_VALUES'
  ) {
    return tPendingTranslation(
      'Average of daily values',
      'Label for an arithmetic mean of daily values over the selected time range.',
      translationKey('Label.AverageOfDailyValues', TranslationNamespace.Analytics),
    );
  }

  const averageSummaryLabel =
    item.summaryType === ChartSummaryType.Average
      ? getAverageSummaryLabel(item.averageLabelGranularity, tPendingTranslation)
      : undefined;

  return (
    item.specificLabel ??
    averageSummaryLabel ??
    getLabel(item, translate) ??
    translate(translationKeyWithoutNamespace('Label.Unknown'))
  );
};

const ChartSummaryItem: FunctionComponent<ChartSummaryItemSpec> = (item) => {
  const { tooltipKey, summaryValueType } = item;
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();

  const { formattedValue, label, tooltip } = useMemo(() => {
    switch (summaryValueType) {
      case SummaryValueType.String: {
        const { value: summaryValue, specificLabel: description } = item;
        return {
          formattedValue: summaryValue,
          label: description,
          tooltip: tooltipKey ? translate(tooltipKey) : null,
        };
      }
      case SummaryValueType.Numeric: {
        const { value, formattingSpec } = item;
        return {
          formattedValue: formatNumberWithSpec(value, formattingSpec, { translate, locale }),
          label: getChartSummaryDescription(item, translate, tPendingTranslation),
          tooltip: tooltipKey ? translate(tooltipKey) : null,
        };
      }
      default: {
        const exhaustiveCheck: never = summaryValueType;
        throw new Error(`Unhandled summary value type ${String(exhaustiveCheck)}`);
      }
    }
  }, [item, translate, tPendingTranslation, locale, tooltipKey, summaryValueType]);

  const comparisonChip: ReactElement | null = useMemo(() => {
    if (summaryValueType !== SummaryValueType.Numeric) {
      return null;
    }
    const { comparisonChipSpec, numberContextMetadata } = item;

    return comparisonChipSpec ? (
      <div className='padding-left-small'>
        <ComparisonChip {...comparisonChipSpec} numberContextMetadata={numberContextMetadata} />
      </div>
    ) : null;
  }, [item, summaryValueType]);

  const startingIcon: ReactElement | null = useMemo(() => {
    if (summaryValueType !== SummaryValueType.Numeric) {
      return null;
    }
    const { formattingSpec } = item;
    return formattingSpec?.icon === NumberIcon.Robux ? (
      <div className='width-[34px] shrink-0 flex items-center'>
        <ListItemLeadingIcon name='icon-filled-robux' className='content-emphasis' />
      </div>
    ) : null;
  }, [item, summaryValueType]);

  return (
    <div className='padding-x-small'>
      <List className='margin-none padding-y-medium padding-x-small'>
        <ListItem
          isContained
          divider='None'
          size='Small'
          className='!padding-x-small !gap-none [&>div]:!padding-y-none [&>div:first-child]:fill [&>div:last-child]:hidden'
          leading={
            <div className='flex wrap items-center width-full'>
              <span className='text-body-medium content-emphasis text-align-x-left'>{label}</span>
              {tooltip && <ChartInfoTooltip title={tooltip} position='top-center' />}
            </div>
          }
        />
        <ListItem
          isContained
          divider='None'
          size='Small'
          className='!padding-x-small !gap-none [&>div]:!padding-y-none [&>div:first-child]:fill [&>div:last-child]:hidden'
          leading={
            <div className='flex items-center width-full'>
              {startingIcon}
              <ListItemText>
                <div className='flex wrap items-center width-full'>
                  <span className='text-heading-medium content-emphasis text-align-x-left [line-height:135%]'>
                    {formattedValue}
                  </span>
                  {comparisonChip}
                </div>
              </ListItemText>
            </div>
          }
        />
      </List>
    </div>
  );
};
export default ChartSummaryItem;
