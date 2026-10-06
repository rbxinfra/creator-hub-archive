import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { LogSeverity } from '../types/LogSeverity';

export type SeveritySelectorProps = {
  readonly allowedSeverities: readonly LogSeverity[];
  readonly value: readonly LogSeverity[];
  readonly onChange: (value: LogSeverity[]) => void;
  readonly label?: FormattedText;
};

const SeveritySelector = ({ allowedSeverities, value, onChange, label }: SeveritySelectorProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLabel =
    label ??
    tPendingTranslation(
      'Severity',
      'Label for the log severity filter.',
      translationKey('ServerDetailsPage.Logs.SeverityLabel', TranslationNamespace.ServerManagement),
    );
  const allSeveritiesLabel = tPendingTranslation(
    'All',
    'Option to include logs of all severities.',
    translationKey('ServerDetailsPage.Logs.Severity.All', TranslationNamespace.ServerManagement),
  );
  const severityLabels = useMemo(
    () => ({
      [LogSeverity.Output]: tPendingTranslation(
        'Output',
        'Output severity option in the log severity filter.',
        translationKey(
          'ServerDetailsPage.Logs.Severity.Output',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Info]: tPendingTranslation(
        'Info',
        'Informational severity option in the log severity filter.',
        translationKey(
          'ServerDetailsPage.Logs.Severity.Info',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Warning]: tPendingTranslation(
        'Warning',
        'Warning severity option in the log severity filter.',
        translationKey(
          'ServerDetailsPage.Logs.Severity.Warning',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Error]: tPendingTranslation(
        'Error',
        'Error severity option in the log severity filter.',
        translationKey(
          'ServerDetailsPage.Logs.Severity.Error',
          TranslationNamespace.ServerManagement,
        ),
      ),
    }),
    [tPendingTranslation],
  );
  // `FilterStringChoice` options are strings, so severities cross the boundary as their enum value.
  const options = useMemo(
    () => allowedSeverities.map((severity) => String(severity)),
    [allowedSeverities],
  );
  const selectedOptions = useMemo(() => value.map((severity) => String(severity)), [value]);
  const optionLabels = useMemo<Record<string, FormattedText>>(
    () =>
      Object.fromEntries(
        allowedSeverities.map((severity) => [String(severity), severityLabels[severity]]),
      ),
    [allowedSeverities, severityLabels],
  );
  const formatOption = useCallback((option: string) => optionLabels[option], [optionLabels]);
  const handleChange = useCallback(
    (nextOptions: string[]) => {
      const selected = new Set(nextOptions);
      // Emit in the order the severities are offered so the trigger label and the resulting query
      // stay the same regardless of which order the creator ticked the boxes in.
      onChange(allowedSeverities.filter((severity) => selected.has(String(severity))));
    },
    [allowedSeverities, onChange],
  );

  return (
    <FilterStringChoice
      className='min-width-[220px]'
      label={resolvedLabel}
      multiple
      truncateValue
      selectedOptions={selectedOptions}
      options={options}
      formatOption={formatOption}
      blankHandling={{ type: BlankHandlingType.Value, value: allSeveritiesLabel }}
      onChange={handleChange}
    />
  );
};

export default withNamespaceSwitchedTranslation(SeveritySelector, [
  TranslationNamespace.ServerManagement,
]);
