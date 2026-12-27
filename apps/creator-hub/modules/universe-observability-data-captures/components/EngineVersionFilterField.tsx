import type { FC } from 'react';
import { useMemo } from 'react';
import type { Control } from 'react-hook-form';
import { useController } from 'react-hook-form';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import useDataCaptureEngineVersions from '../hooks/useDataCaptureEngineVersions';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import type { DataCollectedFilterFormValues } from '../types/dataCaptureFilters';

const NO_OPTIONS: string[] = [];

type EngineVersionFilterFieldProps = {
  readonly control: Control<DataCollectedFilterFormValues>;
  readonly universeId: number;
};

const EngineVersionFilterField: FC<EngineVersionFilterFieldProps> = ({ control, universeId }) => {
  const labels = useDataCollectedLabels();
  const {
    field: { onChange, value },
  } = useController({ control, name: 'engineVersions' });
  const { data, error, isLoading } = useDataCaptureEngineVersions(universeId);
  const blankHandling = useMemo(
    () => ({ type: BlankHandlingType.Value as const, value: labels.selectOption }),
    [labels.selectOption],
  );

  return (
    <FilterStringChoice
      multiple
      size='small'
      label={labels.engineVersion}
      isLoading={isLoading}
      selectedOptions={value ?? NO_OPTIONS}
      options={data ?? NO_OPTIONS}
      formatOption='literal'
      blankHandling={blankHandling}
      helperText={error ? labels.engineVersionsError : undefined}
      hasError={Boolean(error)}
      onChange={onChange}
    />
  );
};

export default EngineVersionFilterField;
