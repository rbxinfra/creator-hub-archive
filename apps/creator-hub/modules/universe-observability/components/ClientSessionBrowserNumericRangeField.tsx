import type { FC } from 'react';
import { useController } from 'react-hook-form';
import type { FormattedText } from '@modules/analytics-translations/types';
import { NumericRangeField } from '@modules/charts-generic/components/NumericRangeField';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import { EMPTY_SESSION_FILTER_NUMERIC_RANGE, type SessionFilterFormValues } from '../types/Filters';

export type SessionBrowserNumericRangeFieldName = keyof Pick<
  SessionFilterFormValues,
  'clientDeviceRamMegabytes' | 'durationMinutes' | 'minFps' | 'clientUsedMemoryMegabytes'
>;

export type ClientSessionBrowserNumericRangeFieldProps = {
  readonly name: SessionBrowserNumericRangeFieldName;
  readonly label: FormattedText;
  readonly minPlaceholder: string;
  readonly maxPlaceholder: string;
  readonly unitSuffix?: string;
};

const ClientSessionBrowserNumericRangeField: FC<ClientSessionBrowserNumericRangeFieldProps> = ({
  name,
  label,
  minPlaceholder,
  maxPlaceholder,
  unitSuffix,
}) => {
  const { control } = useSessionFilterFormContext();
  const {
    field: { value: rangeValue, onChange },
  } = useController({ control, name });

  return (
    <NumericRangeField
      size='Small'
      label={label}
      minPlaceholder={minPlaceholder}
      maxPlaceholder={maxPlaceholder}
      unitSuffix={unitSuffix}
      value={rangeValue ?? EMPTY_SESSION_FILTER_NUMERIC_RANGE}
      onChange={onChange}
    />
  );
};

export default ClientSessionBrowserNumericRangeField;
