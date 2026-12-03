import { useCallback, useId, useMemo, useState } from 'react';
import { Button } from '@rbx/foundation-ui';
import { Locale, useLocalization } from '@rbx/intl';
import { DateTimePicker, PickersUtilsProvider, TextField } from '@rbx/ui';
import type { TDateTimePickerProps } from '@rbx/ui';
import { formatUtcDateTime, fromPickerDate, toPickerDate } from './timeRangePickerDates';
import TimeRangePopover from './TimeRangePopover';
import type { TTimeRangePresetOption } from './TimeRangePopover';

const DATE_TIME_VIEWS: NonNullable<TDateTimePickerProps['views']> = [
  'year',
  'month',
  'day',
  'hours',
  'minutes',
];

// Foundation Tailwind has margin-right-none (--margin-none), not margin-right-0.
const PICKER_FIELD_CLASS_NAME = '[&_.MuiIconButton-edgeEnd]:margin-right-none';

// DateTimePicker uses minDateTime/maxDateTime ahead of minDate/maxDate, so a
// cross-bound passed only as minDate or maxDate is ignored whenever the window
// bound is also set. Fold the tighter instant into the DateTime prop.
const earlierPickerDate = (
  left: Date | null | undefined,
  right: Date | null | undefined,
): Date | undefined => {
  if (!left) {
    return right ?? undefined;
  }
  if (!right) {
    return left;
  }
  return left.getTime() <= right.getTime() ? left : right;
};

const laterPickerDate = (
  left: Date | null | undefined,
  right: Date | null | undefined,
): Date | undefined => {
  if (!left) {
    return right ?? undefined;
  }
  if (!right) {
    return left;
  }
  return left.getTime() >= right.getTime() ? left : right;
};

export type TimeRangeSelection<TPreset extends string> = {
  preset: TPreset;
  customStart?: Date;
  customEnd?: Date;
};

export type TimeRangePresetOption<TPreset extends string> = {
  key: TPreset;
  label: string;
};

export type TimeRangePickerLabels = {
  start: string;
  end: string;
  reset: string;
  cancel: string;
  apply: string;
  after: (date: string) => string;
  before: (date: string) => string;
};

export type TimeRangePickerProps<TPreset extends string> = {
  label: string;
  presets: readonly TimeRangePresetOption<TPreset>[];
  customLabel?: string;
  customPreset?: TPreset;
  labels: TimeRangePickerLabels;
  value: TimeRangeSelection<TPreset>;
  onChange: (value: TimeRangeSelection<TPreset>) => void;
  /**
   * When true, Apply accepts a start-only or end-only range. Clearing both
   * bounds commits `clearedSelection` when the current preset is custom.
   */
  allowPartial?: boolean;
  clearedSelection?: TimeRangeSelection<TPreset>;
  minDateTime?: Date;
  maxDateTime?: Date;
  /** When false, Apply stays disabled until the end is strictly after the start. */
  allowEqualEndpoints?: boolean;
  className?: string;
};

const TimeRangePicker = <TPreset extends string>({
  label,
  presets,
  customLabel,
  customPreset,
  labels,
  value,
  onChange,
  allowPartial = false,
  clearedSelection,
  minDateTime,
  maxDateTime,
  allowEqualEndpoints = true,
  className,
}: TimeRangePickerProps<TPreset>) => {
  const { locale } = useLocalization();
  const startFieldId = useId();
  const endFieldId = useId();
  // Intl.DateTimeFormat rejects zh-CJV (Locale.SimplifiedChineseJV).
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const formatCustomDate = useCallback(
    (date: Date) => formatUtcDateTime(date, resolvedLocale),
    [resolvedLocale],
  );

  const [draftStart, setDraftStart] = useState<Date | null>(value.customStart ?? null);
  const [draftEnd, setDraftEnd] = useState<Date | null>(value.customEnd ?? null);

  // Keep the draft custom range in sync with the committed selection so reopening
  // the picker reflects the last applied range.
  const [prevCustomStart, setPrevCustomStart] = useState(value.customStart);
  const [prevCustomEnd, setPrevCustomEnd] = useState(value.customEnd);
  if (value.customStart !== prevCustomStart || value.customEnd !== prevCustomEnd) {
    setPrevCustomStart(value.customStart);
    setPrevCustomEnd(value.customEnd);
    setDraftStart(value.customStart ?? null);
    setDraftEnd(value.customEnd ?? null);
  }

  const presetRows = useMemo<TTimeRangePresetOption[]>(
    () =>
      presets.map((preset) => ({
        key: preset.key,
        label: preset.label,
        selected: value.preset === preset.key,
        onSelect: () => onChange({ preset: preset.key }),
      })),
    [onChange, presets, value.preset],
  );

  const triggerLabel = useMemo(() => {
    if (customPreset !== undefined && value.preset === customPreset) {
      const { customStart, customEnd } = value;
      if (customStart && customEnd) {
        return `${formatCustomDate(customStart)} - ${formatCustomDate(customEnd)}`;
      }
      if (customStart) {
        return labels.after(formatCustomDate(customStart));
      }
      if (customEnd) {
        return labels.before(formatCustomDate(customEnd));
      }
      return customLabel ?? '';
    }
    return presets.find((preset) => preset.key === value.preset)?.label ?? '';
  }, [customLabel, customPreset, formatCustomDate, labels, presets, value]);

  const bothCleared = !draftStart && !draftEnd;
  const boundsAreOrdered =
    !draftStart ||
    !draftEnd ||
    (allowEqualEndpoints
      ? draftStart.getTime() <= draftEnd.getTime()
      : draftStart.getTime() < draftEnd.getTime());
  const hasRequiredBounds = allowPartial || (!!draftStart && !!draftEnd);
  const canClearToPreset =
    allowPartial &&
    clearedSelection !== undefined &&
    customPreset !== undefined &&
    value.preset === customPreset;
  const canApply = bothCleared ? canClearToPreset : boundsAreOrdered && hasRequiredBounds;

  // The upper bound is the current time when the caller does not pass one.
  // oxlint-disable-next-line react/purity -- read when the picker renders so the bound stays current
  const nowPickerDate = toPickerDate(maxDateTime ?? new Date()) ?? undefined;
  const minPickerDate = toPickerDate(minDateTime) ?? undefined;
  const draftStartPickerDate = toPickerDate(draftStart);
  const draftEndPickerDate = toPickerDate(draftEnd);
  const startMaxDateTime = earlierPickerDate(draftEndPickerDate, nowPickerDate);
  const endMinDateTime = laterPickerDate(draftStartPickerDate, minPickerDate);
  const customAvailable = customLabel !== undefined && customPreset !== undefined;

  return (
    <TimeRangePopover
      label={label}
      triggerLabel={triggerLabel}
      presets={presetRows}
      customLabel={customAvailable ? customLabel : undefined}
      customSelected={customPreset !== undefined && value.preset === customPreset}
      className={className}
      renderPicker={({ closePopover, backToPresets }) => (
        <div className='flex flex-col gap-medium padding-medium min-width-[320px]'>
          <span className='text-body-small content-muted'>{customLabel}</span>
          <div className='flex flex-row gap-small'>
            <PickersUtilsProvider>
              <div className='flex grow-1 flex-col gap-xsmall'>
                <DateTimePicker
                  value={draftStartPickerDate}
                  onChange={(date) => setDraftStart(fromPickerDate(date))}
                  minDateTime={minPickerDate}
                  maxDateTime={startMaxDateTime}
                  views={DATE_TIME_VIEWS}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      id={startFieldId}
                      fullWidth
                      size='small'
                      variant='outlined'
                      label={labels.start}
                      inputProps={{ ...params.inputProps, readOnly: true }}
                      InputProps={{
                        ...params.InputProps,
                        className: params.InputProps?.className
                          ? `${params.InputProps.className} ${PICKER_FIELD_CLASS_NAME}`
                          : PICKER_FIELD_CLASS_NAME,
                      }}
                    />
                  )}
                />
                <div className='flex flex-row justify-start'>
                  <Button
                    variant='Utility'
                    size='XSmall'
                    isDisabled={!draftStart}
                    onClick={() => setDraftStart(null)}>
                    {labels.reset}
                  </Button>
                </div>
              </div>
              <div className='flex grow-1 flex-col gap-xsmall'>
                <DateTimePicker
                  value={draftEndPickerDate}
                  onChange={(date) => setDraftEnd(fromPickerDate(date))}
                  minDateTime={endMinDateTime}
                  maxDateTime={nowPickerDate}
                  views={DATE_TIME_VIEWS}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      id={endFieldId}
                      fullWidth
                      size='small'
                      variant='outlined'
                      label={labels.end}
                      inputProps={{ ...params.inputProps, readOnly: true }}
                      InputProps={{
                        ...params.InputProps,
                        className: params.InputProps?.className
                          ? `${params.InputProps.className} ${PICKER_FIELD_CLASS_NAME}`
                          : PICKER_FIELD_CLASS_NAME,
                      }}
                    />
                  )}
                />
                <div className='flex flex-row justify-start'>
                  <Button
                    variant='Utility'
                    size='XSmall'
                    isDisabled={!draftEnd}
                    onClick={() => setDraftEnd(null)}>
                    {labels.reset}
                  </Button>
                </div>
              </div>
            </PickersUtilsProvider>
          </div>
          <div className='flex flex-row justify-between gap-small'>
            <Button variant='Standard' size='Small' onClick={backToPresets}>
              {labels.cancel}
            </Button>
            <Button
              variant='Emphasis'
              size='Small'
              isDisabled={!canApply}
              onClick={() => {
                if (!draftStart && !draftEnd) {
                  if (clearedSelection) {
                    onChange(clearedSelection);
                  }
                } else if (customPreset !== undefined) {
                  onChange({
                    preset: customPreset,
                    customStart: draftStart ?? undefined,
                    customEnd: draftEnd ?? undefined,
                  });
                }
                closePopover();
              }}>
              {labels.apply}
            </Button>
          </div>
        </div>
      )}
    />
  );
};

export default TimeRangePicker;
