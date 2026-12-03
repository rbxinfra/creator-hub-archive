import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import ControlledFilterEnumChoice from '@modules/charts-generic/components/ControlledFilterEnumChoice';
import useClientSessionDataAvailabilityLabels from '../hooks/useClientSessionDataAvailabilityLabels';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import {
  DATA_AVAILABILITY_FILTER_KEYS,
  DATA_AVAILABILITY_OPTIONS,
  type DataAvailability,
  dataAvailabilityToFilterFlags,
  getDataAvailabilityOptionLabels,
  getSelectedDataAvailability,
} from '../types/DataAvailability';

const FILTER_OVERFLOW_CLASS_NAME = 'min-width-0';

const ClientSessionBrowserDataAvailabilityFilterField: FC = () => {
  const { control, setValue } = useSessionFilterFormContext();
  const labels = useClientSessionDataAvailabilityLabels();
  const optionLabels = useMemo(() => getDataAvailabilityOptionLabels(labels), [labels]);
  const [hasSessionLog, hasPlayerSupportRequest, hasMicroProfiler, hasSceneAnalysis] = useWatch({
    control,
    name: ['hasSessionLog', 'hasPlayerSupportRequest', 'hasMicroProfiler', 'hasSceneAnalysis'],
  });
  const selectedOptions = useMemo(
    () =>
      getSelectedDataAvailability({
        hasSessionLog,
        hasPlayerSupportRequest,
        hasMicroProfiler,
        hasSceneAnalysis,
      }),
    [hasMicroProfiler, hasPlayerSupportRequest, hasSceneAnalysis, hasSessionLog],
  );

  const formatOption = useCallback(
    (option: DataAvailability) => optionLabels[option],
    [optionLabels],
  );

  const handleChange = useCallback(
    (nextOptions: DataAvailability[]) => {
      const flags = dataAvailabilityToFilterFlags(nextOptions);
      DATA_AVAILABILITY_OPTIONS.forEach((option) => {
        const key = DATA_AVAILABILITY_FILTER_KEYS[option];
        setValue(key, flags[key], { shouldDirty: true });
      });
    },
    [setValue],
  );

  return (
    <ControlledFilterEnumChoice
      className={FILTER_OVERFLOW_CLASS_NAME}
      label={labels.browserColumn}
      multiple
      selectedOptions={selectedOptions}
      options={DATA_AVAILABILITY_OPTIONS}
      formatOption={formatOption}
      onChange={handleChange}
    />
  );
};

export default ClientSessionBrowserDataAvailabilityFilterField;
