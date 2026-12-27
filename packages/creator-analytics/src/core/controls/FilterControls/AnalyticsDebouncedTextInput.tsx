import type {
  ChangeEvent as ReactChangeEvent,
  FC,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TextInput, type TTextInputSize } from '@rbx/foundation-ui';
import { usePrevious } from '@rbx/react-utilities';

const DEFAULT_DEBOUNCE_TIME_MS = 300;

export type AnalyticsDebouncedTextInputProps = {
  readonly value: string;
  readonly onDebouncedChange: (input: string) => void;
  readonly debounceTime?: number;
  /** Legacy app fields commit the last edit after unmount; drawer fields cancel it. */
  readonly commitAfterUnmount?: boolean;
  readonly label?: string;
  readonly placeholder?: string;
  readonly size?: TTextInputSize;
  readonly id?: string;
  readonly isDisabled?: boolean;
  readonly className?: string;
  readonly 'data-testid'?: string;
};

export const AnalyticsDebouncedTextInput: FC<AnalyticsDebouncedTextInputProps> = ({
  value,
  onDebouncedChange,
  debounceTime = DEFAULT_DEBOUNCE_TIME_MS,
  commitAfterUnmount = false,
  label,
  placeholder,
  size = 'Medium',
  id,
  isDisabled,
  className,
  'data-testid': dataTestId,
}) => {
  const [innerValue, setInnerValue] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(onDebouncedChange);

  useEffect(() => {
    callbackRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  const clearDebounceTimeout = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const scheduleDebouncedChange = useCallback(
    (nextInput: string) => {
      clearDebounceTimeout();
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null;
        callbackRef.current(nextInput);
      }, debounceTime);
    },
    [clearDebounceTimeout, debounceTime],
  );

  useEffect(
    () => (commitAfterUnmount ? undefined : clearDebounceTimeout),
    [clearDebounceTimeout, commitAfterUnmount],
  );

  const prevValue = usePrevious(value);
  useEffect(() => {
    if (prevValue !== value && value !== innerValue && timeoutRef.current === null) {
      setInnerValue(null);
    }
  }, [value, prevValue, innerValue]);

  const handleChange = useCallback(
    (input: string, overrideDebounce: boolean) => {
      setInnerValue(input);
      if (overrideDebounce || input.length === 0) {
        clearDebounceTimeout();
        onDebouncedChange(input);
      } else {
        scheduleDebouncedChange(input);
      }
    },
    [clearDebounceTimeout, onDebouncedChange, scheduleDebouncedChange],
  );

  const input = (
    <TextInput
      id={id}
      data-testid={dataTestId}
      label={label}
      placeholder={placeholder}
      size={size}
      isDisabled={isDisabled}
      value={innerValue ?? value}
      onChange={(event: ReactChangeEvent<HTMLInputElement>) =>
        handleChange(event.target.value, false)
      }
      onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
          handleChange(event.currentTarget.value, true);
        }
      }}
      onBlur={(event: ReactFocusEvent<HTMLInputElement>) =>
        handleChange(event.currentTarget.value, true)
      }
    />
  );

  return className ? <div className={className}>{input}</div> : input;
};

export default AnalyticsDebouncedTextInput;
