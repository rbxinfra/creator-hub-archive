import type { FC } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import useSessionFilterFormContext from '../hooks/useSessionFilterFormContext';
import { OperatingSystem } from '../types/OperatingSystem';
import { Platform } from '../types/Platform';
import {
  getSessionBrowserOperatingSystemFilterOptions,
  getSessionBrowserPlatformFilterOptions,
} from '../utils/sessionBrowserRaqiFilterOptions';
import RaqiEnumFilterField from './RaqiEnumFilterField';

const RAQI_ENUM_FILTER_FIELDS = {
  platforms: {
    dimension: RAQIV2Dimension.Platform,
    allowedEnum: Platform,
    ...getSessionBrowserPlatformFilterOptions(),
  },
  operatingSystems: {
    dimension: RAQIV2Dimension.OperatingSystem,
    allowedEnum: OperatingSystem,
    ...getSessionBrowserOperatingSystemFilterOptions(),
  },
} as const;

export type ClientSessionBrowserRaqiEnumFilterFieldProps = {
  readonly name: keyof typeof RAQI_ENUM_FILTER_FIELDS;
};

const ClientSessionBrowserRaqiEnumFilterField: FC<ClientSessionBrowserRaqiEnumFilterFieldProps> = ({
  name,
}) => {
  const { control } = useSessionFilterFormContext();
  if (name === 'platforms') {
    const { dimension, multiple, options } = RAQI_ENUM_FILTER_FIELDS.platforms;
    return (
      <RaqiEnumFilterField
        control={control}
        name='platforms'
        dimension={dimension}
        allowedEnum={Platform}
        allowedValues={options}
        multiple={multiple}
      />
    );
  }
  const { dimension, multiple, options } = RAQI_ENUM_FILTER_FIELDS.operatingSystems;
  return (
    <RaqiEnumFilterField
      control={control}
      name='operatingSystems'
      dimension={dimension}
      allowedEnum={OperatingSystem}
      allowedValues={options}
      multiple={multiple}
    />
  );
};

export default ClientSessionBrowserRaqiEnumFilterField;
