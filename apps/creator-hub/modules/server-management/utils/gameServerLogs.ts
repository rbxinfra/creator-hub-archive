import type { GameServerLog as ApiServerLog } from '@rbx/client-server-management-service/v1';
import type { GameServerLog } from '../types/GameServerLog';
import type { GameServerLogFilters } from '../types/GameServerLogControls';

// Backend severity enum: Output=0, Info=1, Warning=2, Error=3
const SEVERITY_ENUM = {
  output: 0,
  info: 1,
  warning: 2,
  error: 3,
} as const;

const SEVERITY_KEYS = ['output', 'info', 'warning', 'error'] as const;

/** Builds the CEL `filter` query param shared by the game server and compute function logs APIs. */
export function logFilterToQuery(filter: GameServerLogFilters) {
  const parts: string[] = [];

  if (filter.severity) {
    const severityFilter = filter.severity;
    const selectedSeverities = SEVERITY_KEYS.filter((key) => severityFilter[key]).map(
      (key) => SEVERITY_ENUM[key],
    );

    // Only add the filter if the selected severities are different from all possible severities
    if (selectedSeverities.length !== SEVERITY_KEYS.length) {
      if (selectedSeverities.length > 0) {
        parts.push(`severity in [${selectedSeverities.join(', ')}]`);
      }
    }
  }

  if (filter.search && filter.search.length > 0) {
    const escaped = filter.search.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
    parts.push(`search == "${escaped}"`);
  }

  if (filter.dateRange?.min) {
    parts.push(`message_timestamp >= "${filter.dateRange.min.toISOString()}"`);
  }

  if (filter.dateRange?.max) {
    parts.push(`message_timestamp <= "${filter.dateRange.max.toISOString()}"`);
  }

  return parts.length > 0 ? parts.join(' && ') : undefined;
}

function toSeverity(severity: ApiServerLog['severity']): GameServerLog['severity'] {
  if (severity === undefined || severity === null) {
    return '';
  }
  // Map log.severity to a translation key string using SEVERITY_ENUM.
  switch (severity as number) {
    case SEVERITY_ENUM.output:
      return 'LogSeverity.Output';
    case SEVERITY_ENUM.info:
      return 'LogSeverity.Info';
    case SEVERITY_ENUM.warning:
      return 'LogSeverity.Warning';
    case SEVERITY_ENUM.error:
      return 'LogSeverity.Error';
    default:
      return '';
  }
}

/** Maps a timestamped API log to the UI log shape. */
export function mapApiServerLog(log: ApiServerLog & { messageTimestampMs: Date }): GameServerLog {
  return {
    id: crypto.randomUUID(),
    messageTimestampMs: log.messageTimestampMs,
    universeId: log.universeId ?? 0,
    placeId: log.placeId ?? '',
    placeVersion: log.placeVersion ?? '',
    jobId: log.jobId ?? '',
    severity: toSeverity(log.severity),
    message: log.message ?? '',
    stackTrace: log.stackTrace,
    messageTemplate: log.messageTemplate,
    context: log.context,
    skippedCount: log.skippedCount,
    rateLimitedCount: log.rateLimitedCount,
    structuredStackTrace: log.structuredStackTrace,
  };
}
