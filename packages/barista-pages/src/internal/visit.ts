import type { ContentRequests } from '../types/content';
import type {
  PageLifecycleEvent,
  PageLifecycleOutcome,
  PageLifecycleStage,
  PageLifecycleState,
} from '../types/page';
import type { Readiness } from './readiness';
import { uniqueFailures } from './requestRuntime';
import { logLifecycleEvent } from './telemetry';
import type { LifecycleLogger } from './telemetry';

type EventPayload = PageLifecycleEvent extends infer Event
  ? Event extends PageLifecycleEvent
    ? Omit<Event, 'durationMs'>
    : never
  : never;

export interface CommittedSnapshot {
  readonly scopeKey: string | undefined;
  readonly stage: PageLifecycleStage;
  readonly readiness: Readiness;
  readonly requests?: ContentRequests;
}

/** A committed visit stores timing and safe status only. It never stores server responses. */
export class Visit {
  private startedAt = 0;
  private started = false;
  private active = false;
  private reachedReady = false;
  private optionalSettled = false;
  private cleanupGeneration = 0;
  private reporter: object | undefined;
  private stage: PageLifecycleStage = 'scope';
  private outcome: PageLifecycleOutcome = 'waiting';
  private scopeKey: string | undefined;
  private signature = '';

  constructor(private logger?: LifecycleLogger) {}

  setLogger(logger: LifecycleLogger | undefined) {
    this.logger = logger;
  }

  activateReporter(token: object) {
    this.reporter = token;
  }

  retireReporter(token: object) {
    if (this.reporter === token) {
      this.reporter = undefined;
    }
  }

  retain() {
    this.cleanupGeneration++;
  }

  private send(payload: EventPayload) {
    if (!this.active) {
      return;
    }

    const event = Object.freeze({
      ...payload,
      durationMs: Math.max(0, performance.now() - this.startedAt),
    });
    const logger = this.logger;
    queueMicrotask(() => {
      // Delivery is ordered after provider commit setup.
      try {
        if (logger) {
          void Promise.resolve(logLifecycleEvent(logger, event)).catch(() => undefined);
        }
      } catch {
        /* Best effort. */
      }
    });
  }

  start() {
    this.retain();
    if (this.started) {
      return;
    }
    this.started = true;
    this.active = true;
    this.startedAt = performance.now();
  }

  private finish(reason: 'unmounted' | 'scope-changed' | 'scope-retired') {
    if (!this.active) {
      return;
    }
    this.send({
      kind: 'ended',
      stage: this.stage,
      outcome: this.outcome,
      reason,
      reachedReady: this.reachedReady,
    });
    this.active = false;
  }

  abandon() {
    const generation = ++this.cleanupGeneration;
    queueMicrotask(() => {
      if (generation === this.cleanupGeneration) {
        this.finish('unmounted');
      }
    });
  }

  commit(snapshot: CommittedSnapshot, token: object) {
    if (token !== this.reporter) {
      return;
    }

    if (this.started && this.scopeKey !== undefined && snapshot.scopeKey !== this.scopeKey) {
      this.finish(snapshot.scopeKey === undefined ? 'scope-retired' : 'scope-changed');
      this.started = false;
      this.reachedReady = false;
      this.optionalSettled = false;
      this.signature = '';
    }

    this.scopeKey = snapshot.scopeKey;
    this.start();
    this.report(snapshot.stage, snapshot.readiness, snapshot.requests);
  }

  private reportState(state: PageLifecycleState) {
    const signature = `${state.stage}:${state.outcome}`;
    this.stage = state.stage;
    this.outcome = state.outcome;
    if (signature === this.signature) {
      return;
    }
    this.signature = signature;
    this.send({ kind: 'state-change', ...state });
  }

  report(stage: PageLifecycleStage, readiness: Readiness, requests?: ContentRequests) {
    if (!this.started) {
      this.start();
    }

    if (readiness.kind === 'waiting') {
      this.stage = stage;
      this.outcome = 'waiting';
      this.signature = `${stage}:waiting`;
      return;
    }

    if (stage === 'scope') {
      return;
    }

    if (readiness.kind === 'error') {
      const failures = Object.freeze(
        uniqueFailures(readiness.failures).map((failure) => Object.freeze(failure)),
      );
      this.reportState({ stage, outcome: 'error', failures });
    } else if (readiness.kind === 'unavailable') {
      this.reportState(
        stage === 'access' && readiness.cause !== 'not-found'
          ? {
              stage,
              outcome: readiness.cause === 'disabled' ? 'disabled' : 'denied',
              requestId: readiness.requestId,
            }
          : { stage, outcome: 'not-found', requestId: readiness.requestId },
      );
    } else if (stage === 'content') {
      const optional = Object.values(requests ?? {}).filter(
        (request) => request.requirement === 'optional',
      );
      const optionalPending = optional.some((request) => request.outcome.kind === 'waiting');
      const degraded = optional.some(
        (request) => request.outcome.kind === 'error' || request.outcome.kind === 'blocked',
      );
      const initial = !this.reachedReady;
      this.reachedReady = true;
      this.reportState({
        stage,
        outcome: 'ready',
        initial,
        degraded,
      });
      if (!this.optionalSettled && optional.length > 0 && !optionalPending) {
        this.optionalSettled = true;
        this.send({
          kind: 'optional-settled',
          degraded,
        });
      }
    }
  }
}
