import type { FC } from 'react';
import type { FormattedText } from '@modules/analytics-translations/types';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import type { SessionFilterFormValues } from '../types/Filters';
import NumericRangeFilterField from './NumericRangeFilterField';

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

  return (
    <NumericRangeFilterField
      control={control}
      name={name}
      label={label}
      minPlaceholder={minPlaceholder}
      maxPlaceholder={maxPlaceholder}
      unitSuffix={unitSuffix}
    />
  );
};

export default ClientSessionBrowserNumericRangeField;
