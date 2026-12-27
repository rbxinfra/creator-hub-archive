import React, { type FC, useCallback, useMemo } from 'react';
import { subDays } from '@rbx/core';
import {
  DateTimePicker,
  supportedLocales,
  type TDateRange,
  type TDateRangePresetOption,
  type TDateTimePickerLabelsDualActions,
  type TSupportedLocale,
} from '@rbx/foundation-ui';
import { useAnalyticsSurfaceState } from '../state/AnalyticsSurfaceStateScope';
import {
  CONTROLS_TRANSLATION_NAMESPACE as CONTROLS_NAMESPACE,
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
} from '../types/metadata';
import {
  AnalyticsDateRangeType,
  type AnalyticsDateRangeType as TAnalyticsDateRangeType,
} from '../types/protocol';
import {
  DATE_RANGE_LABEL_DESCRIPTORS,
  DATE_RANGE_OFFSET_DAYS,
  formatCoreDateRange,
  normalizeCalendarPickerDate,
  toDateTimePickerDate,
} from './calendarDateUtils';
import DatePresetPopoverControl, {
  type TDatePresetOption,
  type TDatePresetPopoverPickerHelpers,
} from './DatePresetPopoverControl';
import { useControlTranslation, normalizeControlLocale } from './useControlTranslation';

const DEFAULT_PICKER_LOCALE: TSupportedLocale = 'en-US';

export const DEFAULT_CORE_DATE_RANGE_OPTIONS: readonly TAnalyticsDateRangeType[] = [
  AnalyticsDateRangeType.Last7Days,
  AnalyticsDateRangeType.Last28Days,
  AnalyticsDateRangeType.Last56Days,
  AnalyticsDateRangeType.Last90Days,
  AnalyticsDateRangeType.Custom,
];

export const isSupportedDateTimePickerLocale = (locale: string): locale is TSupportedLocale =>
  supportedLocales.some((supportedLocale) => supportedLocale === locale);

export type AnalyticsDateRangeControlProps = {
  readonly label?: string;
  readonly dateRangeOptions?: readonly TAnalyticsDateRangeType[];
  readonly rangeType: TAnalyticsDateRangeType;
  readonly startDate: Date;
  readonly endDate: Date;
  readonly minStartDate: Date;
  readonly maxEndDate: Date;
  readonly maxRangeDays?: number;
  readonly className?: string;
  readonly hideCustomRange?: boolean;
  readonly locale?: string;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly formatCustomDateRange?: (locale: string, startDate: Date, endDate: Date) => string;
  readonly onChangeRangeType: (rangeType: TAnalyticsDateRangeType) => void;
  readonly onChangeCustomRange: (startDate: Date, endDate: Date) => void;
};

export const AnalyticsDateRangeControl: FC<AnalyticsDateRangeControlProps> = ({
  label,
  dateRangeOptions = DEFAULT_CORE_DATE_RANGE_OPTIONS,
  rangeType,
  startDate,
  endDate,
  minStartDate,
  maxEndDate,
  maxRangeDays,
  className,
  hideCustomRange = false,
  locale: localeProp,
  translateLabel,
  formatCustomDateRange = formatCoreDateRange,
  onChangeRangeType,
  onChangeCustomRange,
}) => {
  const { translate, locale: hostLocale } = useControlTranslation(translateLabel);
  const locale = normalizeControlLocale(localeProp ?? hostLocale) ?? DEFAULT_PICKER_LOCALE;

  const pickerLocale: TSupportedLocale = isSupportedDateTimePickerLocale(locale)
    ? locale
    : DEFAULT_PICKER_LOCALE;

  const pickerSelectableDateRange = useMemo<TDateRange>(
    () => ({
      startDate: toDateTimePickerDate(minStartDate),
      endDate: toDateTimePickerDate(maxEndDate),
    }),
    [maxEndDate, minStartDate],
  );

  const presetOptions = useMemo(
    () =>
      dateRangeOptions.filter(
        (type) =>
          type !== AnalyticsDateRangeType.Custom &&
          (maxRangeDays === undefined ||
            DATE_RANGE_OFFSET_DAYS[type] <= 0 ||
            DATE_RANGE_OFFSET_DAYS[type] <= maxRangeDays),
      ),
    [dateRangeOptions, maxRangeDays],
  );

  const presets = useMemo<TDatePresetOption[]>(
    () =>
      presetOptions.map((type) => {
        return {
          key: type,
          label: translate(DATE_RANGE_LABEL_DESCRIPTORS[type]),
          selected: rangeType === type,
          onSelect: () => onChangeRangeType(type),
        };
      }),
    [presetOptions, translate, rangeType, onChangeRangeType],
  );

  const pickerPresets = useMemo<TDateRangePresetOption[]>(
    () =>
      presetOptions.map((type) => {
        return {
          key: type,
          label: translate(DATE_RANGE_LABEL_DESCRIPTORS[type]),
          getPresetRange: (): [Date, Date] => {
            const offset = DATE_RANGE_OFFSET_DAYS[type];
            if (offset <= 0) {
              return [maxEndDate, maxEndDate];
            }
            // Subtract calendar days in the picker's frame. Subtracting from UTC midnight
            // first can cross DST and produce a non-midnight instant on the previous local day.
            const pickerEnd = toDateTimePickerDate(maxEndDate);
            return [subDays(pickerEnd, offset - 1), pickerEnd];
          },
        };
      }),
    [presetOptions, translate, maxEndDate],
  );

  const triggerLabel = useMemo(() => {
    if (rangeType === AnalyticsDateRangeType.Custom) {
      return formatCustomDateRange(locale, startDate, endDate);
    }
    return translate(DATE_RANGE_LABEL_DESCRIPTORS[rangeType]);
  }, [rangeType, formatCustomDateRange, locale, startDate, endDate, translate]);

  const applyPickedRange = useCallback(
    (start: Date | null, end: Date | null) => {
      if (!start || !end) {
        return;
      }
      const normalizedStart = normalizeCalendarPickerDate(start);
      const normalizedEnd = normalizeCalendarPickerDate(end);
      const pickerMaxEndDate = toDateTimePickerDate(maxEndDate);
      const matchingPreset = presetOptions.find((type) => {
        const offset = DATE_RANGE_OFFSET_DAYS[type];
        if (offset <= 0) {
          return false;
        }
        const presetStart = subDays(pickerMaxEndDate, offset - 1);
        return (
          start.getFullYear() === presetStart.getFullYear() &&
          start.getMonth() === presetStart.getMonth() &&
          start.getDate() === presetStart.getDate() &&
          end.getFullYear() === pickerMaxEndDate.getFullYear() &&
          end.getMonth() === pickerMaxEndDate.getMonth() &&
          end.getDate() === pickerMaxEndDate.getDate()
        );
      });
      if (matchingPreset) {
        onChangeRangeType(matchingPreset);
      } else {
        onChangeCustomRange(normalizedStart, normalizedEnd);
      }
    },
    [presetOptions, maxEndDate, onChangeCustomRange, onChangeRangeType],
  );

  const dateRangeLabel = translate({ key: 'Label.DateRange', namespace: ANALYTICS_NAMESPACE });

  const customLabel = translate({ key: 'Label.DateCustom', namespace: ANALYTICS_NAMESPACE });

  const pickerLabels = useMemo<TDateTimePickerLabelsDualActions>(
    () => ({
      previousMonth: translate({ key: 'Label.PreviousMonth', namespace: ANALYTICS_NAMESPACE }),
      nextMonth: translate({ key: 'Label.NextMonth', namespace: ANALYTICS_NAMESPACE }),
      apply: translate({ key: 'Action.Apply', namespace: CONTROLS_NAMESPACE }),
      cancel: translate({ key: 'Action.Cancel', namespace: ANALYTICS_NAMESPACE }),
      resetAll: translate({ key: 'Action.ResetAll', namespace: ANALYTICS_NAMESPACE }),
    }),
    [translate],
  );

  const defaultDates = useMemo<[Date, Date]>(
    () => [toDateTimePickerDate(startDate), toDateTimePickerDate(endDate)],
    [startDate, endDate],
  );
  const renderPicker = useCallback(
    ({ closePopover, backToPresets }: TDatePresetPopoverPickerHelpers) => {
      return (
        <DateTimePicker
          variant='Dual'
          labels={pickerLabels}
          locale={pickerLocale}
          defaultDates={defaultDates}
          selectableDateRange={pickerSelectableDateRange}
          presets={pickerPresets}
          maxRangeDays={maxRangeDays}
          onChanged={(start, end) => {
            applyPickedRange(start, end);
            closePopover();
          }}
          onCancel={backToPresets}
        />
      );
    },
    [
      pickerLabels,
      pickerLocale,
      defaultDates,
      pickerSelectableDateRange,
      pickerPresets,
      maxRangeDays,
      applyPickedRange,
    ],
  );

  return (
    <DatePresetPopoverControl
      label={label ?? dateRangeLabel}
      triggerLabel={triggerLabel}
      presets={presets}
      customLabel={hideCustomRange ? undefined : customLabel}
      customSelected={rangeType === AnalyticsDateRangeType.Custom}
      className={className}
      renderPicker={renderPicker}
    />
  );
};

export const AnalyticsSurfaceDateRangeControl: FC<{
  readonly label?: string;
  readonly dateRangeOptions?: readonly TAnalyticsDateRangeType[];
  readonly className?: string;
}> = ({ label, dateRangeOptions, className }) => {
  const surface = useAnalyticsSurfaceState();
  const { supportedRanges, setCustomDateRange } = surface;
  const setCustomRange = useCallback(
    (start: Date, end: Date) => setCustomDateRange(start, end, AnalyticsDateRangeType.Custom),
    [setCustomDateRange],
  );
  const options = useMemo(
    () =>
      dateRangeOptions?.filter((type) => !supportedRanges || supportedRanges.includes(type)) ??
      supportedRanges ??
      DEFAULT_CORE_DATE_RANGE_OPTIONS,
    [dateRangeOptions, supportedRanges],
  );
  return (
    <AnalyticsDateRangeControl
      label={label}
      dateRangeOptions={options}
      hideCustomRange={!options.includes(AnalyticsDateRangeType.Custom)}
      rangeType={surface.rangeType}
      startDate={surface.startDate}
      endDate={surface.endDate}
      minStartDate={surface.minStartDate}
      maxEndDate={surface.maxEndDate}
      maxRangeDays={surface.maxRangeDays}
      onChangeRangeType={surface.setRangeType}
      onChangeCustomRange={setCustomRange}
      className={className}
    />
  );
};
