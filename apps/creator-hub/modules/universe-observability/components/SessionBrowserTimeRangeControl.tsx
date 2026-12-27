import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TimeRangePicker from '@modules/charts-generic/components/TimeRangePicker/TimeRangePicker';
import type {
  TimeRangePickerLabels,
  TimeRangeSelection,
} from '@modules/charts-generic/components/TimeRangePicker/TimeRangePicker';
import { getCurrentDate } from '@modules/charts-generic/utils/dateUtils';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CLIENT_SESSION_LOG_RETENTION_DAYS } from '../types/ClientSession';
import { DateRangePreset, type DateRangeSelection } from '../types/Filters';

const DEFAULT_PRESET_OPTIONS = [
  DateRangePreset.All,
  DateRangePreset.Last1Hour,
  DateRangePreset.Last1Day,
  DateRangePreset.Last7Days,
] as const;

export type SessionBrowserTimeRangePreset = (typeof DEFAULT_PRESET_OPTIONS)[number];

export type SessionBrowserTimeRangeControlProps = {
  readonly value: DateRangeSelection;
  readonly onChange: (value: DateRangeSelection) => void;
  readonly label?: string;
  readonly className?: string;
  /** Presets shown above Custom. Defaults to the session browser set, which includes All. */
  readonly presetOptions?: readonly SessionBrowserTimeRangePreset[];
  /** Overrides the retention floor. Data collected uses the capture query's 30-day window. */
  readonly minDateTime?: Date;
  /** When false, a custom range must end after it starts. */
  readonly allowEqualEndpoints?: boolean;
};

const PRESET_LABEL_KEYS = {
  [DateRangePreset.All]: 'ServerDetailsPage.Logs.DateRange.All',
  [DateRangePreset.Last1Hour]: 'ServerDetailsPage.Logs.DateRange.LastHour',
  [DateRangePreset.Last1Day]: 'ServerDetailsPage.Logs.DateRange.LastDay',
  [DateRangePreset.Last7Days]: 'ServerDetailsPage.Logs.DateRange.LastWeek',
  [DateRangePreset.Custom]: 'ServerDetailsPage.Logs.DateRange.Custom',
} as const satisfies Record<DateRangePreset, string>;

const getRetentionMinDateTime = (now: Date): Date => {
  const utcStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  utcStart.setUTCDate(utcStart.getUTCDate() - CLIENT_SESSION_LOG_RETENTION_DAYS);
  return utcStart;
};

const SessionBrowserTimeRangeControl: FC<SessionBrowserTimeRangeControlProps> = ({
  value,
  onChange,
  label,
  className,
  presetOptions = DEFAULT_PRESET_OPTIONS,
  minDateTime,
  allowEqualEndpoints = true,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const translateServerManagement = useCallback(
    (key: string, args?: { [name: string]: string }) =>
      translate(translationKey(key, TranslationNamespace.ServerManagement), args),
    [translate],
  );
  const resolvedLabel = label ?? translateServerManagement('ServerDetailsPage.Logs.DateRangeLabel');
  const retentionMinDateTime = useMemo(() => getRetentionMinDateTime(getCurrentDate()), []);
  const resolvedMinDateTime = minDateTime ?? retentionMinDateTime;

  const presets = useMemo(
    () =>
      presetOptions.map((preset) => ({
        key: preset,
        label: translateServerManagement(PRESET_LABEL_KEYS[preset]),
      })),
    [presetOptions, translateServerManagement],
  );

  const labels = useMemo<TimeRangePickerLabels>(
    () => ({
      start: translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.Start'),
      end: translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.End'),
      reset: translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.Reset'),
      cancel: translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.Cancel'),
      apply: translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.Apply'),
      after: (date) =>
        translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.After', { date }),
      before: (date) =>
        translateServerManagement('ServerDetailsPage.Logs.DateRange.Custom.Before', { date }),
    }),
    [translateServerManagement],
  );

  const handleChange = useCallback(
    (next: TimeRangeSelection<DateRangePreset>) => {
      if (next.preset !== DateRangePreset.Custom) {
        onChange({ preset: next.preset });
        return;
      }
      if (!next.customStart || !next.customEnd) {
        return;
      }
      onChange({
        preset: DateRangePreset.Custom,
        customStart: next.customStart,
        customEnd: next.customEnd,
      });
    },
    [onChange],
  );

  return (
    <TimeRangePicker
      label={resolvedLabel}
      presets={presets}
      customLabel={translateServerManagement(PRESET_LABEL_KEYS[DateRangePreset.Custom])}
      customPreset={DateRangePreset.Custom}
      labels={labels}
      value={value}
      onChange={handleChange}
      allowEqualEndpoints={allowEqualEndpoints}
      allowPartial={false}
      minDateTime={resolvedMinDateTime}
      className={className ?? 'min-width-[220px]'}
    />
  );
};

export default withNamespaceSwitchedTranslation(SessionBrowserTimeRangeControl, [
  TranslationNamespace.ServerManagement,
]);
