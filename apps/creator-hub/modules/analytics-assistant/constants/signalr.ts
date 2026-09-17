/**
 * SignalR namespace for Analytics Assistant chat feature
 */
export const ANALYTICS_ASSISTANT_NAMESPACE = 'analytics-assistant-workflows';

/**
 * Timeout before forcing final flush if out-of-order messages arrive (in milliseconds)
 */
export const FINISH_STREAMING_TIMEOUT_MS = 3000;

/**
 * When the stream stalls waiting for a missing sequence number, replay the HTTP
 * backlog after this delay to fill the gap (milliseconds).
 */
export const STALL_RECONCILE_TIMEOUT_MS = 1500;

/**
 * Max stall-reconcile attempts before giving up and waiting for isFinal recovery.
 */
export const MAX_STALL_RECONCILE_ATTEMPTS = 5;

/**
 * Treat an in-progress reply stream as silent after three expected 15-second
 * keepalive windows without an ingested chunk.
 */
export const STREAM_SILENCE_TIMEOUT_MS = 45_000;

/**
 * Check often enough to detect silence near the timeout without polling
 * persisted history while keepalives continue to arrive.
 */
export const STREAM_SILENCE_CHECK_INTERVAL_MS = 15_000;
