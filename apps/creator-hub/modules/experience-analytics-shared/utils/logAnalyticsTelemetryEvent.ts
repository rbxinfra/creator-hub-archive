import type { TRawImpressionEvent, UnifiedLogger } from '@rbx/unified-logger';
import { analyticsChartLoadEventstreamEnabled } from '@generated/flags/creatorAnalytics';
import type { AnalyticsRequestTrigger } from '../context/AnalyticsRequestEligibilityContext';

/** How a chart or summary became eligible to request data, as sent on the wire. */
export type TelemetryRequestTrigger =
  | 'eager'
  | 'viewport'
  | 'tabSelection'
  | 'fallback'
  | 'flagOff'
  | 'flagTimeout';

// The wire values are mapped explicitly so that renaming an internal trigger can't change the
// event contract. The chart telemetry processor (developer-analytics, `TryGetRequestTrigger`)
// rejects the whole event for any other value, so add new triggers there before sending them.
export const TelemetryRequestTriggers: Record<AnalyticsRequestTrigger, TelemetryRequestTrigger> = {
  eager: 'eager',
  viewport: 'viewport',
  'tab-selection': 'tabSelection',
  fallback: 'fallback',
  'flag-off': 'flagOff',
  'flag-timeout': 'flagTimeout',
};

const KnownErrorTypes = new Set(['AbortError', 'NetworkError', 'TimeoutError', 'TypeError']);

/** A bounded error classification; never the message, URL, or stack. */
export const getTelemetryErrorType = (error?: Error | null): string | undefined => {
  if (!error?.name) {
    return undefined;
  }
  return KnownErrorTypes.has(error.name) ? error.name : 'other';
};

export const elapsedMilliseconds = (start: number, end: number): number =>
  Math.max(0, Math.round(end - start));

type FlagGatedLoggerState = {
  enabledDecision: boolean | undefined;
  pendingEvents: TRawImpressionEvent[];
  resolutionStarted: boolean;
};

const flagGatedLoggerStates = new WeakMap<UnifiedLogger, FlagGatedLoggerState>();

const getFlagGatedLoggerState = (unifiedLogger: UnifiedLogger): FlagGatedLoggerState => {
  const existingState = flagGatedLoggerStates.get(unifiedLogger);
  if (existingState) {
    return existingState;
  }

  const state: FlagGatedLoggerState = {
    enabledDecision: undefined,
    pendingEvents: [],
    resolutionStarted: false,
  };
  flagGatedLoggerStates.set(unifiedLogger, state);
  return state;
};

/**
 * Logs a Creator Analytics telemetry event (`analyticsChartLoad` and its companions) once
 * `analyticsChartLoadEventstreamEnabled` resolves on. Events sent before the flag resolves are
 * buffered and flushed or dropped together.
 */
const logAnalyticsTelemetryEvent = (
  unifiedLogger: UnifiedLogger,
  event: TRawImpressionEvent,
): void => {
  const state = getFlagGatedLoggerState(unifiedLogger);
  if (state.enabledDecision === true) {
    unifiedLogger.logImpressionEvent(event);
    return;
  }
  if (state.enabledDecision === false) {
    return;
  }

  state.pendingEvents.push(event);
  if (state.resolutionStarted) {
    return;
  }

  state.resolutionStarted = true;
  // Fail closed if a host or test double supplies an incomplete flags implementation.
  const enabledPromise: Promise<boolean> =
    typeof analyticsChartLoadEventstreamEnabled === 'function'
      ? Promise.resolve(analyticsChartLoadEventstreamEnabled())
      : Promise.resolve(false);
  void enabledPromise
    .then((isEnabled) => {
      state.enabledDecision = isEnabled;
      const pendingEvents = state.pendingEvents;
      state.pendingEvents = [];
      if (isEnabled) {
        pendingEvents.forEach((pendingEvent) => unifiedLogger.logImpressionEvent(pendingEvent));
      }
    })
    .catch(() => {
      state.enabledDecision = false;
      state.pendingEvents = [];
    });
};

export default logAnalyticsTelemetryEvent;
