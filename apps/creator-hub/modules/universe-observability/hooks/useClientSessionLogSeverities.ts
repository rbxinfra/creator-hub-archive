import { useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useLocalStorage } from '@rbx/react-utilities';
import type { LogSeverity } from '../types/LogSeverity';
import {
  logSeveritiesToNames,
  namesToLogSeverities,
  syncLogSeveritiesToUrl,
  urlParamsToLogSeverities,
} from '../utils/urlLogSeverityParams';

// localStorage, like the session browser's rows per page: which logs a creator cares about is a
// standing preference, not something tied to one tab's triage.
const SAVED_SEVERITIES_STORAGE_KEY = 'creator-hub:client-session-log-severities';
const NO_SAVED_SEVERITIES: string[] = [];

/**
 * The log severities a creator filters a session's logs by, carried from one session to the next.
 *
 * Why: creators triage sessions one after another, usually looking for the same kind of log (most
 * often errors). Links into a session's details, such as the session browser's rows, don't carry
 * the severity filter, so keeping it only in the URL meant every new session started back at
 * "All" and the creator had to pick the same severities again. The last choice is remembered and
 * used whenever a session opens without severities of its own.
 *
 * Severities named in the URL still win, so Back and a shared link show exactly what they captured.
 * An empty selection means every severity, and choosing it also clears the remembered choice.
 */
const useClientSessionLogSeverities = (allowedSeverities: readonly LogSeverity[]) => {
  const router = useRouter();
  const [savedSeverityNames, setSavedSeverityNames] = useLocalStorage<unknown>(
    SAVED_SEVERITIES_STORAGE_KEY,
    NO_SAVED_SEVERITIES,
  );
  const urlSeverities = useMemo(
    () => urlParamsToLogSeverities(router.query, allowedSeverities),
    [allowedSeverities, router.query],
  );
  const savedSeverities = useMemo(
    () => namesToLogSeverities(savedSeverityNames, allowedSeverities),
    [allowedSeverities, savedSeverityNames],
  );
  // A URL that names no offered severity, e.g. an older link to `severity=Info`, counts as having
  // none, so the remembered choice applies.
  const isUsingSavedSeverities = urlSeverities.length === 0;
  const severities = isUsingSavedSeverities ? savedSeverities : urlSeverities;

  // Writes the remembered severities into this session's URL, so refreshing or sharing the page
  // keeps the filter the creator is looking at. The logs query reads the severities above, not the
  // URL, so this doesn't trigger a second request.
  useEffect(() => {
    if (router.isReady && isUsingSavedSeverities && savedSeverities.length > 0) {
      syncLogSeveritiesToUrl(router, savedSeverities);
    }
  }, [isUsingSavedSeverities, router, savedSeverities]);

  const setSeverities = useCallback(
    (nextSeverities: LogSeverity[]) => {
      setSavedSeverityNames(logSeveritiesToNames(nextSeverities));
      syncLogSeveritiesToUrl(router, nextSeverities);
    },
    [router, setSavedSeverityNames],
  );

  return [severities, setSeverities] as const;
};

export default useClientSessionLogSeverities;
