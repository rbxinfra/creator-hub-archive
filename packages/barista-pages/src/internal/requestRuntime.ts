import type { FailureClass, PageFailure, RetryCapability, WaitReason } from '../shared';
import type { PageGateOutcome } from '../types/gate';
import type { PageDependency, PageRequestOutcome } from '../types/request';

export const NoRecovery: RetryCapability = { canRetry: false };

// Permission decisions are private; recovery is derived directly from request parents/outcomes.
const AccessOutcomes = new WeakMap<object, PageGateOutcome>();

export function setAccessOutcome(request: object, outcome: PageGateOutcome) {
  AccessOutcomes.set(request, outcome);
}

export function accessOutcomeFor(request: object): PageGateOutcome | undefined {
  return AccessOutcomes.get(request);
}

export function uniqueFailures(failures: readonly PageFailure[]): PageFailure[] {
  return [
    ...new Map(
      failures.map((failure) => [
        failure.requestId,
        { requestId: failure.requestId, classification: safeClass(failure.classification) },
      ]),
    ).values(),
  ];
}

export function waitingReason(reasons: readonly WaitReason[]): WaitReason {
  if (reasons.includes('offline')) {
    return 'offline';
  }

  if (reasons.includes('paused')) {
    return 'paused';
  }

  if (reasons.includes('prerequisite')) {
    return 'prerequisite';
  }

  return 'request';
}

export function combineRecovery(recoveries: readonly RetryCapability[]): RetryCapability {
  const actions = [...new Set(recoveries)].filter((recovery) => recovery.canRetry);
  if (actions.length === 0) {
    return NoRecovery;
  }

  return {
    canRetry: true,
    isRetrying: actions.some((action) => action.isRetrying),
    async retry() {
      await Promise.allSettled(actions.map((action) => action.retry()));
    },
  };
}

interface RecoveryRequest {
  readonly outcome: PageRequestOutcome<unknown> | PageGateOutcome;
  readonly parents?: readonly PageDependency<unknown>[];
}

/** Walk blocked parents to failed roots; successful/waiting/skipped requests do not need retry. */
export function recoveryFor(
  requests: readonly RecoveryRequest[],
  failures: readonly PageFailure[],
): RetryCapability {
  const wanted = new Set(failures.map((failure) => failure.requestId));
  const visited = new Set<RecoveryRequest>();
  const roots = new Map<string, RetryCapability>();

  function visit(request: RecoveryRequest) {
    if (visited.has(request)) {
      return;
    }

    visited.add(request);
    const { outcome } = request;
    if (outcome.kind === 'error' && wanted.has(outcome.failure.requestId)) {
      roots.set(outcome.failure.requestId, outcome.recovery);
    } else if (outcome.kind === 'blocked') {
      request.parents?.forEach(visit);
    }
  }

  requests.forEach(visit);
  return combineRecovery([...roots.values()]);
}

export function validateId(id: string) {
  if (!/^[a-z][a-z0-9_.-]{0,79}$/i.test(id)) {
    throw new Error('Barista page/request IDs must be static diagnostic names');
  }
}

const FailureClasses: readonly FailureClass[] = [
  'network',
  'service',
  'invalid-data',
  'contract',
  'unknown',
];

export function safeClass(classification: FailureClass): FailureClass {
  return FailureClasses.includes(classification) ? classification : 'unknown';
}
