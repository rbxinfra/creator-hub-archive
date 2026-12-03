import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import type { Control } from 'react-hook-form';
import { useController } from 'react-hook-form';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import { CaptureServerType } from '../types/dataCapture';
import type { DataCollectedFilterFormValues } from '../types/dataCaptureFilters';

const SERVER_TYPE_OPTIONS: CaptureServerType[] = Object.values(CaptureServerType);
const NO_OPTIONS: CaptureServerType[] = [];

type ServerTypeFilterFieldProps = {
  readonly control: Control<DataCollectedFilterFormValues>;
};

const ServerTypeFilterField: FC<ServerTypeFilterFieldProps> = ({ control }) => {
  const labels = useDataCollectedLabels();
  const {
    field: { onChange, value },
  } = useController({ control, name: 'serverTypes' });
  const blankHandling = useMemo(
    () => ({ type: BlankHandlingType.Value as const, value: labels.selectOption }),
    [labels.selectOption],
  );
  const formatOption = useCallback(
    (serverType: CaptureServerType) => labels.serverTypes[serverType],
    [labels.serverTypes],
  );

  return (
    <FilterStringChoice
      multiple
      size='small'
      label={labels.serverType}
      selectedOptions={value ?? NO_OPTIONS}
      options={SERVER_TYPE_OPTIONS}
      formatOption={formatOption}
      blankHandling={blankHandling}
      onChange={onChange}
    />
  );
};

export default ServerTypeFilterField;
