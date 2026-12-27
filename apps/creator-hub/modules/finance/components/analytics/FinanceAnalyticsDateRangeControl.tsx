import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-analytics/configured';
import { clsx, DateTimePicker, Popover, PopoverContent, PopoverTrigger } from '@rbx/foundation-ui';
import type { TDateRangePresetOption, TDateTimePickerLabelsDualActions } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { formatDateRange } from '@modules/charts-generic/charts/formatters/timeFormatters';
import dateRangeOffsetDays from '@modules/charts-generic/constants/dateRangeOffsetDays';
import useLocale from '@modules/charts-generic/context/useLocale';
import {
  localCalendarDateToUtcMidnight,
  utcMidnightToLocalCalendarDate,
} from '@modules/experience-analytics-shared/utils/dateTimePickerCalendarDateUtils';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useSupportedLocale } from '@modules/monetization-shared/date-picker-input/useSupportedLocale';
import {
  BACKGROUND_CLASS_BY_INPUT_VARIANT,
  DROPDOWN_RADIUS_CLASS_BY_SIZE,
  HEIGHT_CLASS_BY_SIZE,
  ICON_SIZE_CLASS_BY_SIZE,
  interactable,
  PADDING_X_CLASS_BY_SIZE,
  StateLayer,
  STROKE_CLASS_BY_INPUT_VARIANT,
} from '@modules/monetization-shared/lib/foundation-base-shared';
import type {
  TDropdownSize,
  TInputVariant,
} from '@modules/monetization-shared/lib/foundation-base-shared';
import type { FinanceAnalyticsDateRange } from '../../types/financeAnalytics';

const TRIGGER_SIZE: TDropdownSize = 'Medium';
const TRIGGER_VARIANT: TInputVariant = 'Standard';

const LAST_DAYS_RANGE_TYPES = [
  RAQIV2DateRangeType.Last7Days,
  RAQIV2DateRangeType.Last28Days,
  RAQIV2DateRangeType.Last56Days,
] as const;
export const ALL_TIME_RANGE_TYPE = 'AllTime';
const PRESET_RANGE_TYPES = [...LAST_DAYS_RANGE_TYPES, ALL_TIME_RANGE_TYPE] as const;

type PresetRangeType = (typeof PRESET_RANGE_TYPES)[number];
export type FinanceAnalyticsDateRangeType = PresetRangeType | RAQIV2DateRangeType.Custom;

const DAY_MS = 24 * 60 * 60 * 1000;

export const getUtcToday = (): Date => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

/** Inclusive range of `dayCount` whole UTC days ending on the UTC-midnight `endDate`. */
export const getRangeEndingOn = (endDate: Date, dayCount: number): FinanceAnalyticsDateRange => ({
  startDate: new Date(endDate.getTime() - (dayCount - 1) * DAY_MS),
  endDate,
});

export const getPresetRange = (
  type: PresetRangeType,
  minStartDate: Date,
  maxEndDate: Date,
): FinanceAnalyticsDateRange =>
  type === ALL_TIME_RANGE_TYPE
    ? { startDate: minStartDate, endDate: maxEndDate }
    : getRangeEndingOn(maxEndDate, dateRangeOffsetDays[type]);

type FinanceAnalyticsDateRangeControlProps = {
  rangeType: FinanceAnalyticsDateRangeType;
  range: FinanceAnalyticsDateRange;
  minStartDate: Date;
  maxEndDate: Date;
  onChange: (rangeType: FinanceAnalyticsDateRangeType, range: FinanceAnalyticsDateRange) => void;
};

const FinanceAnalyticsDateRangeControl: FC<FinanceAnalyticsDateRangeControlProps> = ({
  rangeType,
  range,
  minStartDate,
  maxEndDate,
  onChange,
}) => {
  const locale = useLocale();
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  const pickerLocale = useSupportedLocale();
  const [open, setOpen] = useState(false);

  const presetLabels = useMemo<Record<PresetRangeType, string>>(
    () => ({
      [RAQIV2DateRangeType.Last7Days]: translate('Date.Last7Days'),
      [RAQIV2DateRangeType.Last28Days]: translate('Date.Last28Days'),
      [RAQIV2DateRangeType.Last56Days]: translate('Date.Last56Days'),
      [ALL_TIME_RANGE_TYPE]: translate('Date.AllTime'),
    }),
    [translate],
  );
  const rangeForPreset = useCallback(
    (type: PresetRangeType) => getPresetRange(type, minStartDate, maxEndDate),
    [maxEndDate, minStartDate],
  );
  const pickerPresets = useMemo<TDateRangePresetOption[]>(
    () =>
      PRESET_RANGE_TYPES.map((type) => ({
        key: type,
        label: presetLabels[type],
        getPresetRange: () => {
          const presetRange = rangeForPreset(type);
          return [
            utcMidnightToLocalCalendarDate(presetRange.startDate),
            utcMidnightToLocalCalendarDate(presetRange.endDate),
          ];
        },
      })),
    [presetLabels, rangeForPreset],
  );
  const labels = useMemo<TDateTimePickerLabelsDualActions>(
    () => ({
      previousMonth: translate('Action.PreviousMonth'),
      nextMonth: translate('Action.NextMonth'),
      apply: translate('Action.ConfirmDate'),
      cancel: translate('Action.CancelDate'),
      resetAll: translate('Action.ResetDate'),
    }),
    [translate],
  );
  const triggerLabel =
    rangeType === RAQIV2DateRangeType.Custom
      ? formatDateRange(locale, range.startDate, range.endDate)
      : presetLabels[rangeType];
  const dateRangeLabel = translate('Aria.DateRange');
  const handleChanged = useCallback(
    (startDate: Date | null, endDate: Date | null) => {
      if (!startDate || !endDate) {
        return;
      }
      const nextRange = {
        startDate: localCalendarDateToUtcMidnight(startDate),
        endDate: localCalendarDateToUtcMidnight(endDate),
      };
      const matchingPreset = PRESET_RANGE_TYPES.find((type) => {
        const presetRange = rangeForPreset(type);
        return (
          presetRange.startDate.getTime() === nextRange.startDate.getTime() &&
          presetRange.endDate.getTime() === nextRange.endDate.getTime()
        );
      });
      onChange(matchingPreset ?? RAQIV2DateRangeType.Custom, nextRange);
      setOpen(false);
    },
    [onChange, rangeForPreset],
  );
  const handleCancel = useCallback(() => setOpen(false), []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* oxlint-disable-next-line react/forbid-elements -- Foundation has no date-input trigger; Button only supports a leading icon and Dropdown owns its menu and chevron. */}
        <button
          type='button'
          className={clsx(
            interactable,
            'flex items-center self-start gap-small cursor-pointer text-label-medium content-action-standard stroke-emphasis data-[state=open]:stroke-system-emphasis',
            BACKGROUND_CLASS_BY_INPUT_VARIANT[TRIGGER_VARIANT],
            STROKE_CLASS_BY_INPUT_VARIANT[TRIGGER_VARIANT],
            DROPDOWN_RADIUS_CLASS_BY_SIZE[TRIGGER_SIZE],
            HEIGHT_CLASS_BY_SIZE[TRIGGER_SIZE],
            PADDING_X_CLASS_BY_SIZE[TRIGGER_SIZE],
          )}
          data-testid='financeAnalyticsDateRange'>
          <StateLayer />
          <span>{triggerLabel}</span>
          <span
            aria-hidden='true'
            className={clsx(ICON_SIZE_CLASS_BY_SIZE[TRIGGER_SIZE], 'icon icon-regular-calendar')}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side='bottom'
        align='start'
        sideOffset={4}
        collisionPadding={16}
        ariaLabel={dateRangeLabel}
        className='max-height-[var(--radix-popover-content-available-height)] max-width-[var(--radix-popover-content-available-width)] scroll [overscroll-behavior:contain]'>
        {open ? (
          <DateTimePicker
            key={`${range.startDate.getTime()}-${range.endDate.getTime()}`}
            variant='Dual'
            hasActions
            labels={labels}
            locale={pickerLocale}
            defaultDates={[
              utcMidnightToLocalCalendarDate(range.startDate),
              utcMidnightToLocalCalendarDate(range.endDate),
            ]}
            selectableDateRange={{
              startDate: utcMidnightToLocalCalendarDate(minStartDate),
              endDate: utcMidnightToLocalCalendarDate(maxEndDate),
            }}
            presets={pickerPresets}
            onChanged={handleChanged}
            onCancel={handleCancel}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

export default FinanceAnalyticsDateRangeControl;
