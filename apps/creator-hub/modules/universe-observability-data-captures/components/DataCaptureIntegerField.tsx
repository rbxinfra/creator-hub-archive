import type { ChangeEvent, FC } from 'react';
import { useCallback } from 'react';
import { TextInput } from '@rbx/foundation-ui';
import { DIGIT_INPUT_PATTERN } from '../constants/dataCaptureFormConstants';

type DataCaptureIntegerFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isRequired?: boolean;
  isDisabled?: boolean;
  error?: string;
  helperText?: string;
};

const DataCaptureIntegerField: FC<DataCaptureIntegerFieldProps> = ({
  label,
  value,
  onChange,
  isRequired = false,
  isDisabled = false,
  error,
  helperText,
}) => {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;
      if (!DIGIT_INPUT_PATTERN.test(nextValue)) {
        return;
      }
      onChange(nextValue);
    },
    [onChange],
  );

  return (
    <TextInput
      size='Medium'
      label={label}
      value={value}
      inputMode='numeric'
      isRequired={isRequired}
      isDisabled={isDisabled}
      hasError={error !== undefined}
      error={error}
      helperText={error === undefined ? helperText : undefined}
      onChange={handleChange}
    />
  );
};

export default DataCaptureIntegerField;
