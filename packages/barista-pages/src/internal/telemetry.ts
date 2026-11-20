import type { UnifiedLogger } from '@rbx/unified-logger';
import type { PageLifecycleEvent } from '../types/page';

export type LifecycleLogger = Pick<UnifiedLogger, 'logWebVitalsEvent'>;

/** Explicit serialization keeps observer data and host scope out of package-owned parameters. */
export function logLifecycleEvent(logger: LifecycleLogger, event: PageLifecycleEvent): unknown {
  const parameters: Record<string, string> = {
    schemaVersion: '1',
    durationMs: String(Math.round(event.durationMs)),
    kind: event.kind,
  };

  if (event.kind === 'state-change' || event.kind === 'ended') {
    parameters.stage = event.stage;
    parameters.outcome = event.outcome;
  }

  if (event.kind === 'state-change' && event.outcome === 'ready') {
    parameters.initial = String(event.initial);
    parameters.degraded = String(event.degraded);
  }

  if (event.kind === 'optional-settled') {
    parameters.degraded = String(event.degraded);
  }

  if (event.kind === 'ended') {
    parameters.reason = event.reason;
    parameters.reachedReady = String(event.reachedReady);
  }

  // JavaScript sinks may return a promise despite the logger's void declaration.
  const send: (input: Parameters<LifecycleLogger['logWebVitalsEvent']>[0]) => unknown =
    logger.logWebVitalsEvent.bind(logger);

  return send({ eventName: 'baristaPageLifecycle', parameters });
}
