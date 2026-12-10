import { useEffect, useRef } from 'react';
import { uuidService } from '@rbx/core';
import { useStableCallback } from '@rbx/react-utilities';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import logAnalyticsTelemetryEvent, {
  elapsedMilliseconds,
  getTelemetryErrorType,
  TelemetryRequestTriggers,
} from '../utils/logAnalyticsTelemetryEvent';

const TabSummaryLoadEventType = 'analyticsTabSummaryLoad';
const TabSummaryLoadSchemaVersion = 1;

type TabSummaryLoadOutcome =
  | 'success'
  | 'noData'
  | 'responseFailed'
  | 'forbidden'
  | 'interruptedByUiChange'
  | 'unmountWhilePending';

export type TabSummaryQueryStatus = {
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  isUserForbidden: boolean;
  error: Error | null;
  hasSummaryItems: boolean;
};

export type TabSummaryTelemetryEntry = {
  key: string | number;
  /** Identifies the request; a change while pending interrupts the attempt. */
  queryHash: string;
  isEnabled: boolean;
  ignoreCache: boolean;
  metric: string;
  componentKey?: string;
  universeId?: number;
  status: TabSummaryQueryStatus;
};

type TabSummaryAttempt = {
  attemptId: string;
  queryHash: string;
  startedAt: number;
  clientCacheStatus: ClientCacheStatus;
  metric: string;
  componentKey?: string;
  universeId?: number;
  sent: boolean;
};

/**
 * Emits one terminal `analyticsTabSummaryLoad` event for each tab-label summary request: the
 * summary-only requests a tabbed chart card makes for its inactive tabs' labels. An attempt starts
 * when its request is enabled, so a card that never becomes eligible sends nothing.
 */
const useTabSummaryLoadTelemetry = (entries: readonly TabSummaryTelemetryEntry[]): void => {
  // Optional: a host without a logger (a story, a test) still renders; it just sends nothing.
  const unifiedLogger = useOptionalUnifiedLoggerProvider()?.unifiedLogger;
  const { trigger } = useAnalyticsRequestEligibility();
  const attempts = useRef(new Map<string | number, TabSummaryAttempt>());

  const emit = useStableCallback(
    (attempt: TabSummaryAttempt, outcome: TabSummaryLoadOutcome, error?: Error | null) => {
      if (attempt.sent || trigger === null) {
        return;
      }
      attempt.sent = true;
      if (unifiedLogger === undefined) {
        return;
      }
      const errorType = getTelemetryErrorType(error);
      logAnalyticsTelemetryEvent(unifiedLogger, {
        eventName: TabSummaryLoadEventType,
        parameters: {
          schemaVersion: String(TabSummaryLoadSchemaVersion),
          attemptId: attempt.attemptId,
          outcome,
          requestDurationMs: String(elapsedMilliseconds(attempt.startedAt, performance.now())),
          metric: attempt.metric,
          ...(attempt.componentKey === undefined ? {} : { componentKey: attempt.componentKey }),
          ...(attempt.universeId === undefined ? {} : { universeId: String(attempt.universeId) }),
          requestTrigger: TelemetryRequestTriggers[trigger],
          clientCacheStatus: attempt.clientCacheStatus,
          ...(errorType === undefined ? {} : { errorType }),
        },
      });
    },
  );

  useEffect(() => {
    const currentAttempts = attempts.current;
    const currentKeys = new Set(entries.map((entry) => entry.key));
    currentAttempts.forEach((attempt, key) => {
      if (!currentKeys.has(key)) {
        emit(attempt, 'interruptedByUiChange');
        currentAttempts.delete(key);
      }
    });

    entries.forEach((entry) => {
      let attempt = currentAttempts.get(entry.key);
      if (attempt !== undefined && attempt.queryHash !== entry.queryHash) {
        emit(attempt, 'interruptedByUiChange');
        currentAttempts.delete(entry.key);
        attempt = undefined;
      }
      if (!entry.isEnabled || trigger === null) {
        return;
      }

      const { status } = entry;
      const isSettled = !status.isPending && !status.isFetching;
      if (attempt === undefined) {
        attempt = {
          attemptId: uuidService.generateRandomUuid(),
          queryHash: entry.queryHash,
          startedAt: performance.now(),
          // A request that is already settled the first time it's enabled was served from cache.
          clientCacheStatus: entry.ignoreCache ? 'disabled' : isSettled ? 'hit' : 'miss',
          metric: entry.metric,
          componentKey: entry.componentKey,
          universeId: entry.universeId,
          sent: false,
        };
        currentAttempts.set(entry.key, attempt);
      }
      if (attempt.sent || !isSettled) {
        return;
      }

      if (status.isError) {
        emit(attempt, status.isUserForbidden ? 'forbidden' : 'responseFailed', status.error);
      } else {
        emit(attempt, status.hasSummaryItems ? 'success' : 'noData');
      }
    });
  }, [emit, entries, trigger]);

  useEffect(() => {
    const currentAttempts = attempts.current;
    return () => {
      currentAttempts.forEach((attempt) => emit(attempt, 'unmountWhilePending'));
      currentAttempts.clear();
    };
  }, [emit]);
};

export default useTabSummaryLoadTelemetry;
