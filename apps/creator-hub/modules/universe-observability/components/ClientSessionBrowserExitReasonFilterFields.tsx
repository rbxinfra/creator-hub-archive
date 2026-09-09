import type { FC } from 'react';
import { useCallback } from 'react';
import { useController } from 'react-hook-form';
import type { FormattedText } from '@modules/analytics-translations/types';
import ControlledFilterEnumChoice from '@modules/charts-generic/components/ControlledFilterEnumChoice';
import useClientSessionStatusLabels from '../hooks/useClientSessionStatusLabels';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import { ClientSessionExitReason } from '../types/ClientSessionExitReason';

const EXIT_REASON_FILTER_OPTIONS: ClientSessionExitReason[] = [
  ClientSessionExitReason.Crashed,
  ClientSessionExitReason.Ended,
  ClientSessionExitReason.Active,
];

const EMPTY_SELECTED_OPTIONS: ClientSessionExitReason[] = [];

export type ClientSessionBrowserExitReasonFilterFieldsProps = {
  readonly label: FormattedText;
};

const ClientSessionBrowserExitReasonFilterFields: FC<
  ClientSessionBrowserExitReasonFilterFieldsProps
> = ({ label }) => {
  const statusLabels = useClientSessionStatusLabels();
  const { control } = useSessionFilterFormContext();
  const {
    field: { value: selectedValues, onChange },
  } = useController({ control, name: 'exitReasons' });

  const formatOption = useCallback(
    (exitReason: ClientSessionExitReason) => statusLabels[exitReason],
    [statusLabels],
  );

  return (
    <ControlledFilterEnumChoice
      label={label}
      multiple
      selectedOptions={selectedValues ?? EMPTY_SELECTED_OPTIONS}
      options={EXIT_REASON_FILTER_OPTIONS}
      formatOption={formatOption}
      onChange={onChange}
    />
  );
};

export default ClientSessionBrowserExitReasonFilterFields;
