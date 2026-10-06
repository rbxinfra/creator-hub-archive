import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { LogSeverity } from '../types/LogSeverity';

export type ClientSessionLogColumnLabels = {
  readonly time: FormattedText;
  readonly severity: FormattedText;
  readonly message: FormattedText;
  readonly stackTrace: FormattedText;
};

export type ClientSessionLogSeverityLabels = {
  readonly [TSeverity in LogSeverity]: FormattedText;
};

export type ClientSessionLogLabels = {
  readonly columnLabels: ClientSessionLogColumnLabels;
  readonly severityLabels: ClientSessionLogSeverityLabels;
};

/**
 * The column headings and severity names a client session's logs are presented under, shared by the
 * rendered table and its CSV export so both name a log the same way.
 *
 * Consumers must register TranslationNamespace.ServerManagement.
 */
const useClientSessionLogLabels = (): ClientSessionLogLabels => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const columnLabels = useMemo(
    () => ({
      time: tPendingTranslation(
        'Time',
        'Column heading for the time when a client session log was created.',
        translationKey('Label.ClientSessionLogTime', TranslationNamespace.ServerManagement),
      ),
      severity: tPendingTranslation(
        'Severity',
        'Column heading for the severity of a client session log.',
        translationKey('Label.ClientSessionLogSeverity', TranslationNamespace.ServerManagement),
      ),
      message: tPendingTranslation(
        'Message',
        'Column heading for a client session log message.',
        translationKey('Label.ClientSessionLogMessage', TranslationNamespace.ServerManagement),
      ),
      stackTrace: tPendingTranslation(
        'Stack trace',
        'Column heading for a client session log stack trace.',
        translationKey('Label.ClientSessionLogStackTrace', TranslationNamespace.ServerManagement),
      ),
    }),
    [tPendingTranslation],
  );
  const severityLabels = useMemo(
    () => ({
      [LogSeverity.Output]: tPendingTranslation(
        'Output',
        'Output severity label for a client session log.',
        translationKey(
          'Label.ClientSessionLogSeverity.Output',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Info]: tPendingTranslation(
        'Info',
        'Informational severity label for a client session log.',
        translationKey(
          'Label.ClientSessionLogSeverity.Info',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Warning]: tPendingTranslation(
        'Warning',
        'Warning severity label for a client session log.',
        translationKey(
          'Label.ClientSessionLogSeverity.Warning',
          TranslationNamespace.ServerManagement,
        ),
      ),
      [LogSeverity.Error]: tPendingTranslation(
        'Error',
        'Error severity label for a client session log.',
        translationKey(
          'Label.ClientSessionLogSeverity.Error',
          TranslationNamespace.ServerManagement,
        ),
      ),
    }),
    [tPendingTranslation],
  );

  return useMemo(() => ({ columnLabels, severityLabels }), [columnLabels, severityLabels]);
};

export default useClientSessionLogLabels;
