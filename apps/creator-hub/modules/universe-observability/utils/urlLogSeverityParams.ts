import type { NextRouter } from 'next/router';
import { LogSeverity } from '../types/LogSeverity';
import { replaceManagedQueryParams, toStringList, type QueryRecord } from './urlDateRangeParams';

const LOG_SEVERITY_QUERY_KEY = 'severity';
const MANAGED_QUERY_KEYS = [LOG_SEVERITY_QUERY_KEY] as const;

/** Severities → their names (`Warning`, `Error`), the form they take in the URL and in storage. */
export const logSeveritiesToNames = (severities: readonly LogSeverity[]): string[] =>
  severities.map((severity) => LogSeverity[severity]);

/**
 * Severity names → the allowed severities they name, in `allowedSeverities` order. Accepts any
 * value, since names come back from the URL and from storage, and anything else (an unknown name,
 * a severity that's no longer offered, a malformed stored value) is dropped.
 */
export const namesToLogSeverities = (
  names: unknown,
  allowedSeverities: readonly LogSeverity[],
): LogSeverity[] => {
  const severityNames: unknown[] = Array.isArray(names) ? names : [];
  return allowedSeverities.filter((severity) => severityNames.includes(LogSeverity[severity]));
};

/** URL query → the allowed severities it names, in `allowedSeverities` order. */
export const urlParamsToLogSeverities = (
  query: QueryRecord,
  allowedSeverities: readonly LogSeverity[],
): LogSeverity[] =>
  namesToLogSeverities(toStringList(query[LOG_SEVERITY_QUERY_KEY]), allowedSeverities);

/** Selected severities → URL query (shallow replace); no selection, meaning all, drops the param. */
export const syncLogSeveritiesToUrl = (
  router: Pick<NextRouter, 'query' | 'pathname' | 'replace'>,
  severities: readonly LogSeverity[],
): void => {
  replaceManagedQueryParams(
    router,
    MANAGED_QUERY_KEYS,
    severities.length === 0 ? {} : { [LOG_SEVERITY_QUERY_KEY]: logSeveritiesToNames(severities) },
  );
};
