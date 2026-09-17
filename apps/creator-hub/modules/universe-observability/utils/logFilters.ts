import { LogFilterSchema, type LogFilter } from '../types/Filters';
import type { LogSeverity } from '../types/LogSeverity';

export const getSessionLogDateRange = (
  startedTime: Date,
  durationMilliseconds: number | null,
): NonNullable<LogFilter['dateRange']> => ({
  min: startedTime,
  // Active sessions have no duration. Leaving max open lets refetches include newly emitted logs.
  max:
    durationMilliseconds === null
      ? undefined
      : new Date(startedTime.getTime() + durationMilliseconds),
});

export const getLogFilter = (
  severity?: LogSeverity,
  logSearchKey?: string,
): LogFilter | undefined => {
  const filter = LogFilterSchema.parse({
    severities: severity === undefined ? undefined : [severity],
    logSearchKey,
  });
  return Object.keys(filter).length > 0 ? filter : undefined;
};

export const clientLogFilterToQuery = (filter: LogFilter | undefined): string | undefined => {
  if (!filter) {
    return undefined;
  }

  const parts: string[] = [];
  if (filter.severities?.length) {
    parts.push(`severity in [${filter.severities.join(',')}]`);
  }
  if (filter.logSearchKey) {
    const escapedSearch = filter.logSearchKey.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
    parts.push(`search == "${escapedSearch}"`);
  }
  if (filter.dateRange?.min) {
    parts.push(`message_timestamp >= "${filter.dateRange.min.toISOString()}"`);
  }
  if (filter.dateRange?.max) {
    parts.push(`message_timestamp <= "${filter.dateRange.max.toISOString()}"`);
  }

  return parts.length > 0 ? parts.join(' && ') : undefined;
};
