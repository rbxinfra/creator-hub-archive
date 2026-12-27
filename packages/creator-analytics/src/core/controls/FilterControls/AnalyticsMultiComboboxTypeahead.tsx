import React, { useCallback, useMemo } from 'react';
import type { TTextInputSize } from '@rbx/foundation-ui';
import { AnalyticsComboboxTypeahead, ComboboxTypeaheadOption } from './AnalyticsComboboxTypeahead';

export type AnalyticsMultiComboboxTypeaheadProps<TOption extends string> = {
  readonly options: readonly TOption[];
  readonly value: readonly TOption[];
  readonly setValue: (value: TOption[]) => void;
  readonly getOptionLabel: (option: TOption) => string;
  readonly label?: string;
  readonly placeholder: string;
  readonly isLoading?: boolean;
  readonly size?: TTextInputSize;
  readonly className?: string;
  readonly error?: string;
};

export const AnalyticsMultiComboboxTypeahead = <TOption extends string>({
  options,
  value,
  setValue,
  getOptionLabel,
  label,
  placeholder,
  isLoading,
  size,
  className,
  error,
}: AnalyticsMultiComboboxTypeaheadProps<TOption>) => {
  const optionsWithLabels = useMemo(
    () => options.map((option) => ({ option, label: getOptionLabel(option) })),
    [options, getOptionLabel],
  );

  const selectedLabel = useMemo(() => {
    if (value.length === 0) {
      return '';
    }
    const selectedSet = new Set<TOption>(value);
    return optionsWithLabels
      .filter(({ option }) => selectedSet.has(option))
      .map(({ label: optionLabel }) => optionLabel)
      .join(', ');
  }, [value, optionsWithLabels]);

  const toggleOption = useCallback(
    (option: TOption) => {
      if (value.includes(option)) {
        setValue(value.filter((selected) => selected !== option));
        return;
      }
      setValue([...value, option]);
    },
    [value, setValue],
  );

  return (
    <AnalyticsComboboxTypeahead
      label={label}
      placeholder={placeholder}
      selectedLabel={selectedLabel}
      hasResults={optionsWithLabels.length > 0}
      disabled={isLoading}
      size={size}
      className={className}
      error={error}>
      {({ searchText }) => {
        const query = searchText.trim().toLowerCase();
        const visible = query
          ? optionsWithLabels.filter((entry) => entry.label.toLowerCase().includes(query))
          : optionsWithLabels;
        return visible.map(({ option, label: optionLabel }) => (
          <ComboboxTypeaheadOption
            key={option}
            label={optionLabel}
            isSelected={value.includes(option)}
            onClick={() => toggleOption(option)}
          />
        ));
      }}
    </AnalyticsComboboxTypeahead>
  );
};

export default AnalyticsMultiComboboxTypeahead;
