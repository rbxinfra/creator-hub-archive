import type { FC } from 'react';
import { useCallback } from 'react';
import { Checkbox } from '@rbx/foundation-ui';

export type DataCaptureQueryOption = {
  value: string;
  label: string;
};

type DataCaptureQueryCheckboxesProps = {
  label: string;
  options: readonly DataCaptureQueryOption[];
  selectedValues: readonly string[];
  onChange: (values: string[]) => void;
  error?: string;
};

const DataCaptureQueryCheckboxes: FC<DataCaptureQueryCheckboxesProps> = ({
  label,
  options,
  selectedValues,
  onChange,
  error,
}) => {
  const handleCheckedChange = useCallback(
    (optionValue: string, isChecked: boolean | 'indeterminate') => {
      if (isChecked === true) {
        onChange([...selectedValues, optionValue]);
        return;
      }
      onChange(selectedValues.filter((value) => value !== optionValue));
    },
    [onChange, selectedValues],
  );

  return (
    <fieldset className='flex flex-col gap-small margin-none padding-none stroke-none [min-inline-size:auto]'>
      <legend className='text-label-medium content-emphasis padding-bottom-small'>{label}</legend>
      {options.map((option) => (
        <Checkbox
          key={option.value}
          size='Medium'
          placement='Start'
          label={option.label}
          isChecked={selectedValues.includes(option.value)}
          onCheckedChange={(isChecked) => {
            handleCheckedChange(option.value, isChecked);
          }}
        />
      ))}
      {error === undefined ? null : (
        <span className='text-body-small content-system-alert' role='alert'>
          {error}
        </span>
      )}
    </fieldset>
  );
};

export default DataCaptureQueryCheckboxes;
