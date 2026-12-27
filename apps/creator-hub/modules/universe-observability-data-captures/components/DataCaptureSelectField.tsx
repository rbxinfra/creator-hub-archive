import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { Autocomplete, AutocompleteOption, Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type DataCaptureSelectOption = {
  value: string;
  label: string;
};

type DataCaptureSelectFieldBaseProps = {
  label: string;
  placeholder?: string;
  options: readonly DataCaptureSelectOption[];
  isDisabled?: boolean;
  hasError?: boolean;
  /** Replaces the hint and marks the field invalid. */
  error?: string;
  hint?: string;
};

type DataCaptureSingleSelectFieldProps = DataCaptureSelectFieldBaseProps & {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
};

type DataCaptureMultiSelectFieldProps = DataCaptureSelectFieldBaseProps & {
  multiple: true;
  value: readonly string[];
  onChange: (value: string[]) => void;
};

type DataCaptureSelectFieldProps =
  | DataCaptureSingleSelectFieldProps
  | DataCaptureMultiSelectFieldProps;

const DataCaptureSelectField: FC<DataCaptureSelectFieldProps> = (props) => {
  const { label, placeholder, options, isDisabled = false, hasError = false, error, hint } = props;
  const showError = hasError || error !== undefined;
  const hintText = error ?? hint;
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [inputValue, setInputValue] = useState('');
  const selectPlaceholder = translate(
    translationKey('Placeholder.SelectAnOption', TranslationNamespace.Analytics),
  );
  const noValuesLabel = translate(
    translationKey('Label.NoValuesAvailable', TranslationNamespace.Analytics),
  );
  const resolvedPlaceholder = placeholder ?? selectPlaceholder;
  const visibleOptions = useMemo(() => {
    const query = inputValue.trim().toLocaleLowerCase();
    if (!props.multiple || query === '') {
      return options;
    }
    return options.filter((option) => option.label.toLocaleLowerCase().includes(query));
  }, [inputValue, options, props.multiple]);
  const multipleValue = props.multiple ? props.value : undefined;
  const selectedValues = useMemo(
    () => (multipleValue === undefined ? [] : [...multipleValue]),
    [multipleValue],
  );
  const removeLabel = useCallback(
    (selectedLabel: string) =>
      tPendingTranslation(
        'Remove {item}',
        'Accessible name for removing a selected data capture option. {item} is the option label.',
        translationKey('Aria.DataCapture.RemoveOption', TranslationNamespace.Analytics),
        { item: selectedLabel },
      ),
    [tPendingTranslation],
  );

  if (props.multiple) {
    return (
      <Autocomplete
        className='width-full'
        size='Medium'
        label={label}
        multiple
        value={selectedValues}
        placeholder={resolvedPlaceholder}
        isDisabled={isDisabled}
        hasError={showError}
        helperText={hintText}
        inputValue={inputValue}
        emptyState={noValuesLabel}
        removeLabel={removeLabel}
        onInputValueChange={setInputValue}
        onValueChange={(nextValue) => {
          setInputValue('');
          props.onChange(nextValue);
        }}>
        {visibleOptions.map((option) => (
          <AutocompleteOption key={option.value} value={option.value} title={option.label} />
        ))}
      </Autocomplete>
    );
  }

  return (
    <Dropdown
      className='width-full'
      size='Medium'
      label={label}
      value={props.value}
      placeholder={resolvedPlaceholder}
      isDisabled={isDisabled}
      hasError={showError}
      hint={hintText}
      onValueChange={props.onChange}>
      <Menu>
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value} title={option.label} />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default DataCaptureSelectField;
