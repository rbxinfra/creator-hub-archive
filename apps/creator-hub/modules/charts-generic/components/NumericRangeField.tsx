import type { ChangeEvent, FC, FocusEvent } from 'react';
import { useCallback, useRef, useState } from 'react';
import { TextInput } from '@rbx/foundation-ui';

const DECIMAL_INPUT_PATTERN = /^\d*\.?\d*$/;
const INTEGER_INPUT_PATTERN = /^\d*$/;
const ONE_DECIMAL_INPUT_PATTERN = /^\d*\.?\d?$/;

export type NumericRangeMaxDecimalPlaces = 0 | 1;

const inputPattern = (maxDecimalPlaces: NumericRangeMaxDecimalPlaces | undefined): RegExp => {
  if (maxDecimalPlaces === 0) {
    return INTEGER_INPUT_PATTERN;
  }
  if (maxDecimalPlaces === 1) {
    return ONE_DECIMAL_INPUT_PATTERN;
  }
  return DECIMAL_INPUT_PATTERN;
};

export type NumericRangeValue = {
  min?: number;
  max?: number;
};

export type NumericRangeFieldSize = 'Small' | 'Medium';

export type NumericRangeFieldProps = {
  label: string;
  minPlaceholder: string;
  maxPlaceholder: string;
  unitSuffix?: string;
  value: NumericRangeValue;
  onChange: (value: NumericRangeValue) => void;
  size: NumericRangeFieldSize;
  /** When true, blur rewrites a pair whose min is greater than its max. */
  swapInvertedBoundsOnBlur?: boolean;
  /** Caps digits after the decimal point. Omit to allow any decimal length. */
  maxDecimalPlaces?: NumericRangeMaxDecimalPlaces;
  error?: string;
};

type NumericRangeBound = 'min' | 'max';

const EMPTY_NUMERIC_RANGE: NumericRangeValue = {};

const isNumericRangeBound = (value: string | undefined): value is NumericRangeBound =>
  value === 'min' || value === 'max';

const toInputValue = (value: number | undefined): string =>
  value === undefined ? '' : String(value);

const parseInputValue = (rawValue: string): number | null => {
  if (rawValue === '' || rawValue === '.') {
    return null;
  }
  const parsedValue = Number(rawValue);
  return Number.isFinite(parsedValue) ? parsedValue : null;
};

const compactRange = (range: NumericRangeValue, swapInvertedBounds: boolean): NumericRangeValue => {
  const nextRange: NumericRangeValue = {};
  if (range.min !== undefined) {
    nextRange.min = range.min;
  }
  if (range.max !== undefined) {
    nextRange.max = range.max;
  }
  if (
    swapInvertedBounds &&
    nextRange.min !== undefined &&
    nextRange.max !== undefined &&
    nextRange.min > nextRange.max
  ) {
    return { min: nextRange.max, max: nextRange.min };
  }
  if (nextRange.min === undefined && nextRange.max === undefined) {
    return EMPTY_NUMERIC_RANGE;
  }
  return nextRange;
};

export const NumericRangeField: FC<NumericRangeFieldProps> = ({
  label,
  minPlaceholder,
  maxPlaceholder,
  unitSuffix,
  value,
  onChange,
  size,
  swapInvertedBoundsOnBlur = false,
  maxDecimalPlaces,
  error,
}) => {
  const boundsRef = useRef<HTMLDivElement>(null);
  const [focusedBound, setFocusedBound] = useState<NumericRangeBound | null>(null);
  const [draftInput, setDraftInput] = useState('');
  const heading = unitSuffix === undefined ? label : `${label} (${unitSuffix})`;
  const labelClassName =
    size === 'Small' ? 'text-label-small content-emphasis' : 'text-label-medium content-emphasis';

  const updateRange = useCallback(
    (bound: NumericRangeBound, nextValue: number | null) => {
      const nextRange: NumericRangeValue = {};
      const min = bound === 'min' ? (nextValue ?? undefined) : value.min;
      const max = bound === 'max' ? (nextValue ?? undefined) : value.max;
      if (min !== undefined) {
        nextRange.min = min;
      }
      if (max !== undefined) {
        nextRange.max = max;
      }
      onChange(
        nextRange.min === undefined && nextRange.max === undefined
          ? EMPTY_NUMERIC_RANGE
          : nextRange,
      );
    },
    [onChange, value.max, value.min],
  );

  const handleBoundFocus = useCallback(
    (bound: NumericRangeBound) => {
      setFocusedBound(bound);
      setDraftInput(toInputValue(value[bound]));
    },
    [value],
  );

  const handleBoundChange = useCallback(
    (bound: NumericRangeBound, event: ChangeEvent<HTMLInputElement>) => {
      const inputValue = event.target.value;
      if (!inputPattern(maxDecimalPlaces).test(inputValue)) {
        return;
      }
      setDraftInput(inputValue);
      updateRange(bound, parseInputValue(inputValue));
    },
    [maxDecimalPlaces, updateRange],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const bound = event.currentTarget.dataset.bound;
      if (!isNumericRangeBound(bound)) {
        return;
      }
      handleBoundFocus(bound);
    },
    [handleBoundFocus],
  );

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const bound = event.currentTarget.dataset.bound;
      if (!isNumericRangeBound(bound)) {
        return;
      }
      handleBoundChange(bound, event);
    },
    [handleBoundChange],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const nextFocused = event.relatedTarget;
      if (nextFocused instanceof Node && boundsRef.current?.contains(nextFocused)) {
        return;
      }
      onChange(compactRange(value, swapInvertedBoundsOnBlur));
      setFocusedBound(null);
    },
    [onChange, swapInvertedBoundsOnBlur, value],
  );

  return (
    <div className='flex flex-col gap-small width-full'>
      <span className={labelClassName}>{heading}</span>
      <div ref={boundsRef} className='flex flex-row gap-small width-full'>
        <TextInput
          data-bound='min'
          size={size}
          inputMode={maxDecimalPlaces === 0 ? 'numeric' : 'decimal'}
          placeholder={minPlaceholder}
          aria-label={`${label} ${minPlaceholder}`}
          value={focusedBound === 'min' ? draftInput : toInputValue(value.min)}
          hasError={error !== undefined}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
        />
        <TextInput
          data-bound='max'
          size={size}
          inputMode={maxDecimalPlaces === 0 ? 'numeric' : 'decimal'}
          placeholder={maxPlaceholder}
          aria-label={`${label} ${maxPlaceholder}`}
          value={focusedBound === 'max' ? draftInput : toInputValue(value.max)}
          hasError={error !== undefined}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
        />
      </div>
      {error === undefined ? null : (
        <span className='text-caption-small content-system-alert'>{error}</span>
      )}
    </div>
  );
};
