import type { ChangeEvent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
  DateTimePicker,
  IconButton,
  Popover,
  PopoverAnchor,
  PopoverContent,
  TextInput,
} from '@rbx/foundation-ui';
import type { TDateTimePickerLabelsNav, TTextInputSize } from '@rbx/foundation-ui';

export interface DateTimeInputProps {
  label: string;
  placeholder: string;
  size?: TTextInputSize;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  pickerLabels: TDateTimePickerLabelsNav;
  openPickerLabel: string;
  pickerAriaLabel: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  helperText?: string;
  error?: string;
}

export const formatDigitsAsDate = (input: string): string => {
  const digits = input.replaceAll(/\D/g, '').slice(0, 8);
  let result = digits.slice(0, 2);
  if (digits.length >= 2) {
    result += '/';
  }
  if (digits.length > 2) {
    result += digits.slice(2, 4);
  }
  if (digits.length >= 4) {
    result += '/';
  }
  if (digits.length > 4) {
    result += digits.slice(4);
  }
  return result;
};

const formatDateToString = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day}/${date.getFullYear()}`;
};

const parseDateFromString = (value: string): Date | null => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) {
    return null;
  }
  const [, month, day, year] = match;
  const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    parsedDate.getMonth() !== Number(month) - 1 ||
    parsedDate.getDate() !== Number(day) ||
    parsedDate.getFullYear() !== Number(year)
  ) {
    return null;
  }
  return parsedDate;
};

const DateTimeInput = ({
  label,
  placeholder,
  size = 'Medium',
  value,
  onChange,
  onBlur,
  pickerLabels,
  openPickerLabel,
  pickerAriaLabel,
  isRequired,
  isDisabled,
  helperText,
  error,
}: DateTimeInputProps) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (isDisabled) {
        return;
      }
      const rawInput = event.target.value;
      let digits = rawInput.replaceAll(/\D/g, '').slice(0, 8);
      const previousDigits = value.replaceAll(/\D/g, '');
      if (digits === previousDigits && rawInput.length < value.length) {
        digits = digits.slice(0, -1);
      }
      onChange(formatDigitsAsDate(digits));
    },
    [isDisabled, onChange, value],
  );
  const handleDateSelected = useCallback(
    (date: Date | null) => {
      if (date) {
        onChange(formatDateToString(date));
      }
      setIsPickerOpen(false);
    },
    [onChange],
  );
  const handleOpenChange = useCallback(
    (nextIsOpen: boolean) => {
      if (!isDisabled) {
        setIsPickerOpen(nextIsOpen);
      }
    },
    [isDisabled],
  );
  const handleTogglePicker = useCallback(() => {
    if (!isDisabled) {
      setIsPickerOpen((currentIsOpen) => !currentIsOpen);
    }
  }, [isDisabled]);
  const defaultDate = useMemo(() => parseDateFromString(value), [value]);

  return (
    <Popover open={isPickerOpen && !isDisabled} onOpenChange={handleOpenChange}>
      <PopoverAnchor asChild>
        <div>
          <TextInput
            label={label}
            placeholder={placeholder}
            size={size}
            value={value}
            onChange={handleChange}
            onBlur={onBlur}
            inputMode='numeric'
            autoComplete='bday'
            maxLength={10}
            isRequired={isRequired}
            isDisabled={isDisabled}
            helperText={helperText}
            error={error}
            trailingIconNode={
              <IconButton
                className='margin-right-[-10px]'
                icon='icon-regular-calendar'
                ariaLabel={openPickerLabel}
                variant='Utility'
                size='Medium'
                isDisabled={isDisabled}
                onClick={handleTogglePicker}
              />
            }
          />
        </div>
      </PopoverAnchor>
      <PopoverContent side='bottom' align='start' ariaLabel={pickerAriaLabel}>
        <DateTimePicker
          labels={pickerLabels}
          hasActions={false}
          defaultDates={defaultDate}
          onChanged={handleDateSelected}
        />
      </PopoverContent>
    </Popover>
  );
};

export default DateTimeInput;
