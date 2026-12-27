import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { escapeFileName } from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type {
  ClientSessionLogColumnLabels,
  ClientSessionLogSeverityLabels,
} from '../hooks/useClientSessionLogLabels';
import type { ClientSessionLog } from '../types/ClientSession';
import type { ServerLog } from '../types/ServerSession';
import { formatServerLogStackFrame } from './formatServerLogStackFrame';
import { serializeSessionCsv } from './serializeSessionCsv';

type LogLabels = {
  readonly columnLabels: ClientSessionLogColumnLabels;
  readonly severityLabels: ClientSessionLogSeverityLabels;
};

/**
 * The rows the table is showing, in the order it is showing them. Times are written in UTC rather
 * than the reader's locale so an exported log lines up with every other timestamp the service
 * reports, and a stack trace is carried in full on its own column instead of the row the table
 * expands to reveal it.
 */
export const buildClientSessionLogsCsv = ({
  logs,
  columnLabels,
  severityLabels,
}: LogLabels & { readonly logs: readonly ClientSessionLog[] }): string =>
  serializeSessionCsv([
    [columnLabels.time, columnLabels.severity, columnLabels.message, columnLabels.stackTrace],
    ...logs.map((log) => [
      log.messageTimestampMs.toISOString(),
      severityLabels[log.severity],
      log.message,
      log.stackTrace ?? '',
    ]),
  ]);

export const buildServerSessionLogsCsv = ({
  logs,
  columnLabels,
  severityLabels,
  translate,
  showStructuredStackTraces,
}: LogLabels & {
  readonly logs: readonly ServerLog[];
  readonly translate: TranslationKeyToFormattedText;
  readonly showStructuredStackTraces: boolean;
}): string =>
  serializeSessionCsv([
    [
      columnLabels.time,
      columnLabels.severity,
      columnLabels.message,
      columnLabels.stackTrace,
      translate(
        translationKey(
          'ServerDetailsPage.Logs.Header.MessageTemplate',
          TranslationNamespace.ServerManagement,
        ),
      ),
      translate(
        translationKey(
          'ServerDetailsPage.Logs.Header.MessageContext',
          TranslationNamespace.ServerManagement,
        ),
      ),
      // Keep the API field names for these machine-readable counts, not interpolated badge text.
      'skippedCount',
      'rateLimitedCount',
    ],
    ...logs.map((log) => [
      log.messageTimestampMs.toISOString(),
      severityLabels[log.severity],
      log.message,
      showStructuredStackTraces && log.structuredStackTrace.length
        ? log.structuredStackTrace
            .map((frame) => formatServerLogStackFrame(frame, translate))
            .join('\n')
        : (log.stackTrace ?? ''),
      log.messageTemplate ?? '',
      log.context ?? '',
      log.skippedCount,
      log.rateLimitedCount,
    ]),
  ]);

export const getClientSessionLogsCsvFileName = (sessionId: string): string =>
  `client-session-logs-${escapeFileName(sessionId)}.csv`;

export const getServerSessionLogsCsvFileName = (jobId: string): string =>
  `server-logs-${escapeFileName(jobId)}.csv`;
