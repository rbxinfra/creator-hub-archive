import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import TimeRangePicker from '@modules/charts-generic/components/TimeRangePicker/TimeRangePicker';
import type { TimeRangePickerLabels } from '@modules/charts-generic/components/TimeRangePicker/TimeRangePicker';

const SERVER_MANAGEMENT_NAMESPACE = 'CreatorDashboard.ServerManagement';

export type ServerLogDateRangePreset = 'all' | 'last1Hour' | 'last1Day' | 'last7Days' | 'custom';

const PRESET_LABEL_KEYS = {
  all: 'ServerDetailsPage.Logs.DateRange.All',
  last1Hour: 'ServerDetailsPage.Logs.DateRange.LastHour',
  last1Day: 'ServerDetailsPage.Logs.DateRange.LastDay',
  last7Days: 'ServerDetailsPage.Logs.DateRange.LastWeek',
  custom: 'ServerDetailsPage.Logs.DateRange.Custom',
} as const satisfies Record<ServerLogDateRangePreset, string>;

export interface ServerLogDateRangeSelection {
  preset: ServerLogDateRangePreset;
  customStart?: Date;
  customEnd?: Date;
}

export interface ServerLogsDateRangeControlProps {
  label: string;
  options: ServerLogDateRangePreset[];
  value: ServerLogDateRangeSelection;
  onChange: (value: ServerLogDateRangeSelection) => void;
}

const CLEARED_SELECTION: ServerLogDateRangeSelection = { preset: 'all' };

const ServerLogsDateRangeControl: FunctionComponent<ServerLogsDateRangeControlProps> = ({
  label,
  options,
  value,
  onChange,
}) => {
  const { translateWithNamespace } = useTranslation();
  const customAvailable = options.includes('custom');

  const presets = useMemo(
    () =>
      options
        .filter((option) => option !== 'custom')
        .map((preset) => ({
          key: preset,
          label: translateWithNamespace(SERVER_MANAGEMENT_NAMESPACE, PRESET_LABEL_KEYS[preset]),
        })),
    [options, translateWithNamespace],
  );

  const labels = useMemo<TimeRangePickerLabels>(
    () => ({
      start: translateWithNamespace(
        SERVER_MANAGEMENT_NAMESPACE,
        'ServerDetailsPage.Logs.DateRange.Custom.Start',
      ),
      end: translateWithNamespace(
        SERVER_MANAGEMENT_NAMESPACE,
        'ServerDetailsPage.Logs.DateRange.Custom.End',
      ),
      reset: translateWithNamespace(
        SERVER_MANAGEMENT_NAMESPACE,
        'ServerDetailsPage.Logs.DateRange.Custom.Reset',
      ),
      cancel: translateWithNamespace(
        SERVER_MANAGEMENT_NAMESPACE,
        'ServerDetailsPage.Logs.DateRange.Custom.Cancel',
      ),
      apply: translateWithNamespace(
        SERVER_MANAGEMENT_NAMESPACE,
        'ServerDetailsPage.Logs.DateRange.Custom.Apply',
      ),
      after: (date) =>
        translateWithNamespace(
          SERVER_MANAGEMENT_NAMESPACE,
          'ServerDetailsPage.Logs.DateRange.Custom.After',
          { date },
        ),
      before: (date) =>
        translateWithNamespace(
          SERVER_MANAGEMENT_NAMESPACE,
          'ServerDetailsPage.Logs.DateRange.Custom.Before',
          { date },
        ),
    }),
    [translateWithNamespace],
  );

  return (
    <TimeRangePicker
      label={label}
      presets={presets}
      customLabel={
        customAvailable
          ? translateWithNamespace(SERVER_MANAGEMENT_NAMESPACE, PRESET_LABEL_KEYS.custom)
          : undefined
      }
      customPreset={customAvailable ? 'custom' : undefined}
      labels={labels}
      value={value}
      onChange={onChange}
      allowPartial
      clearedSelection={CLEARED_SELECTION}
      className='min-width-[220px]'
    />
  );
};

export default ServerLogsDateRangeControl;
