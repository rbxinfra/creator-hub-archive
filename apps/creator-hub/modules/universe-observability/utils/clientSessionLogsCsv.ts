import { escapeFileName } from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import type {
  ClientSessionLogColumnLabels,
  ClientSessionLogSeverityLabels,
} from '../hooks/useClientSessionLogLabels';
import type { ClientSessionLog } from '../types/ClientSession';

const CSV_DELIMITER = ',';
const CSV_ROW_SEPARATOR = '\n';
// RFC 4180: a field carrying the delimiter, a double quote, or a line break has to be quoted, and
// its own quotes doubled. `@rbx/core`'s `escapeCSVField` quotes only on the delimiter, which drops
// everything past a quote and splits a row on a line break — both of which a log message and a
// multi-line stack trace hit routinely. Escaping here keeps that fix scoped to this export.
const FIELDS_REQUIRING_QUOTES = new RegExp(`["${CSV_DELIMITER}\\r\\n]`, 'u');

const escapeField = (value: string): string =>
  FIELDS_REQUIRING_QUOTES.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

type BuildClientSessionLogsCsvParams = {
  readonly logs: readonly ClientSessionLog[];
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
}: BuildClientSessionLogsCsvParams): string =>
  [
    [columnLabels.time, columnLabels.severity, columnLabels.message, columnLabels.stackTrace],
    ...logs.map((log) => [
      log.messageTimestampMs.toISOString(),
      severityLabels[log.severity],
      log.message,
      log.stackTrace ?? '',
    ]),
  ]
    .map((row) => row.map(escapeField).join(CSV_DELIMITER))
    .join(CSV_ROW_SEPARATOR);

export const getClientSessionLogsCsvFileName = (sessionId: string): string =>
  `client-session-logs-${escapeFileName(sessionId)}.csv`;
