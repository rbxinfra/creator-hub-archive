import type { FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import {
  DateTimePicker,
  type TDateTimePickerLabelsSingleActions,
  type TSupportedLocale,
} from '@rbx/foundation-ui';
import {
  CONTROLS_TRANSLATION_NAMESPACE as CONTROLS_NAMESPACE,
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
} from '../types/metadata';
import {
  AnalyticsSingleDateType,
  formatCoreSingleDate,
  SINGLE_DATE_LABEL_DESCRIPTORS,
  type AnalyticsSingleDateType as TAnalyticsSingleDateType,
} from './calendarDateUtils';
import DatePresetPopoverControl, {
  type TDatePresetOption,
  type TDatePresetPopoverPickerHelpers,
} from './DatePresetPopoverControl';
import { useControlTranslation, normalizeControlLocale } from './useControlTranslation';

const DEFAULT_PICKER_LOCALE: TSupportedLocale = 'en-US';

function resolveSingleDatePickerLocale(requested: string | undefined): TSupportedLocale {
  const locale = normalizeControlLocale(requested) ?? DEFAULT_PICKER_LOCALE;
  try {
    const [supported] = Intl.DateTimeFormat.supportedLocalesOf(locale);
    // Foundation 0.146 passes the exact tag to Intl for month names and week start.
    // Its declared list omits nl-NL and ar-001; ar-SA is not an alias (Sunday vs Monday).
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- adapt only an Intl-validated tag to the narrower Foundation prop.
    return supported === undefined ? DEFAULT_PICKER_LOCALE : (supported as TSupportedLocale);
  } catch (error) {
    if (error instanceof RangeError) {
      return DEFAULT_PICKER_LOCALE;
    }
    throw error;
  }
}

export type AnalyticsSingleDateControlProps = {
  readonly singleDateOptions: readonly TAnalyticsSingleDateType[];
  readonly date: Date;
  readonly minStartDate: Date;
  readonly maxEndDate: Date;
  readonly singleDateType: TAnalyticsSingleDateType;
  readonly onChangeDate: (date: Date) => void;
  readonly onChangeDateType: (type: TAnalyticsSingleDateType) => void;
  readonly locale?: string;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly formatCustomSingleDate?: (locale: string, date: Date) => string;
  readonly className?: string;
};

export const AnalyticsSingleDateControl: FC<AnalyticsSingleDateControlProps> = ({
  singleDateOptions,
  date,
  minStartDate,
  maxEndDate,
  singleDateType,
  onChangeDate,
  onChangeDateType,
  locale: localeProp,
  translateLabel,
  formatCustomSingleDate = formatCoreSingleDate,
  className,
}) => {
  const { translate, locale: hostLocale } = useControlTranslation(translateLabel);
  const locale = useMemo(
    () => resolveSingleDatePickerLocale(localeProp ?? hostLocale),
    [localeProp, hostLocale],
  );

  const presetOptions = useMemo(
    () => singleDateOptions.filter((t) => t !== AnalyticsSingleDateType.Custom),
    [singleDateOptions],
  );
  const supportsCustom = singleDateOptions.includes(AnalyticsSingleDateType.Custom);

  const presets = useMemo<TDatePresetOption[]>(
    () =>
      presetOptions.map((type) => {
        return {
          key: type,
          label: translate(SINGLE_DATE_LABEL_DESCRIPTORS[type]),
          selected: singleDateType === type,
          onSelect: () => onChangeDateType(type),
        };
      }),
    [presetOptions, translate, singleDateType, onChangeDateType],
  );

  const triggerLabel = useMemo(() => {
    if (singleDateType === AnalyticsSingleDateType.Custom) {
      return formatCustomSingleDate(locale, date);
    }
    return translate(SINGLE_DATE_LABEL_DESCRIPTORS[singleDateType]);
  }, [singleDateType, formatCustomSingleDate, locale, date, translate]);

  const applyPickedDate = useCallback(
    (selected: Date | null) => {
      if (selected) {
        onChangeDate(selected);
      }
    },
    [onChangeDate],
  );

  const dateLabel = translate({ key: 'Label.Date', namespace: ANALYTICS_NAMESPACE });
  const customLabel = translate({ key: 'Label.DateCustom', namespace: ANALYTICS_NAMESPACE });

  const pickerLabels = useMemo<TDateTimePickerLabelsSingleActions>(
    () => ({
      previousMonth: translate({ key: 'Label.PreviousMonth', namespace: ANALYTICS_NAMESPACE }),
      nextMonth: translate({ key: 'Label.NextMonth', namespace: ANALYTICS_NAMESPACE }),
      apply: translate({ key: 'Action.Apply', namespace: CONTROLS_NAMESPACE }),
      cancel: translate({ key: 'Action.Cancel', namespace: ANALYTICS_NAMESPACE }),
    }),
    [translate],
  );

  const selectableDateRange = useMemo(
    () => ({ startDate: minStartDate, endDate: maxEndDate }),
    [minStartDate, maxEndDate],
  );

  const renderPicker = useCallback(
    ({ closePopover, backToPresets }: TDatePresetPopoverPickerHelpers) => (
      <DateTimePicker
        variant='Single'
        labels={pickerLabels}
        locale={locale}
        defaultDates={date}
        selectableDateRange={selectableDateRange}
        onChanged={(selected) => {
          applyPickedDate(selected);
          closePopover();
        }}
        onCancel={backToPresets}
      />
    ),
    [pickerLabels, locale, date, selectableDateRange, applyPickedDate],
  );

  if (singleDateOptions.length === 1) {
    return null;
  }

  return (
    <DatePresetPopoverControl
      label={dateLabel}
      triggerLabel={triggerLabel}
      presets={presets}
      customLabel={supportsCustom ? customLabel : undefined}
      customSelected={singleDateType === AnalyticsSingleDateType.Custom}
      className={className}
      renderPicker={renderPicker}
    />
  );
};
