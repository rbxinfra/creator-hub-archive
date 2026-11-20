import { onlineManager } from '@tanstack/react-query';
import type { FailureClass, RefreshHealth, RetryCapability, WaitReason } from '../shared';
import type { ErrorDecision } from '../types/query';
import type { PageRequestOutcome } from '../types/request';
import type { QueryDeclaration } from './declaration';
import { NoRecovery, safeClass } from './requestRuntime';

export type NormalizedObserver<Data, Error> = {
  readonly fetchStatus: 'fetching' | 'paused' | 'idle';
  readonly isPlaceholderData: boolean;
} & (
  | { readonly status: 'success'; readonly data: Data; readonly error: null }
  | { readonly status: 'pending'; readonly data: undefined; readonly error: null }
  | { readonly status: 'error'; readonly data: Data | undefined; readonly error: Error }
);

function observerWaitReason(
  fetchStatus: NormalizedObserver<unknown, unknown>['fetchStatus'],
): WaitReason {
  if (fetchStatus !== 'paused') {
    return 'request';
  }

  if (!onlineManager.isOnline()) {
    return 'offline';
  }

  return 'paused';
}

function refreshHealth<Data, Error>(
  declaration: QueryDeclaration<unknown, Data, Error>,
  observer: NormalizedObserver<Data, Error>,
  recovery: RetryCapability,
): RefreshHealth {
  if (observer.status === 'error') {
    return {
      kind: 'error',
      failure: {
        requestId: declaration.id,
        classification: failureClassification(declaration, observer.error),
      },
      recovery,
    };
  }

  if (observer.fetchStatus === 'paused') {
    return { kind: 'paused' };
  }

  if (observer.fetchStatus === 'fetching') {
    return { kind: 'refreshing' };
  }

  return { kind: 'idle' };
}

export function failureOutcome<Data, Error>(
  declaration: QueryDeclaration<unknown, Data, Error>,
  error: Error,
  recovery: RetryCapability,
): PageRequestOutcome<Data> {
  let decision: ErrorDecision =
    declaration.purpose === 'access-prerequisite' && declaration.onError === undefined
      ? { kind: 'not-found' }
      : { kind: 'error', classification: 'unknown' };

  try {
    decision =
      declaration.onError?.classify?.(error) ?? declaration.classifyError?.(error) ?? decision;
  } catch {
    decision = { kind: 'error', classification: 'contract' };
  }

  return {
    kind: 'error',
    failure: {
      requestId: declaration.id,
      classification:
        decision.kind === 'not-found' ? 'unknown' : safeClass(decision.classification),
    },
    presentation: decision.kind === 'not-found' ? 'not-found' : 'error',
    recovery,
  };
}

export function normalize<Data, Error>(
  declaration: QueryDeclaration<unknown, Data, Error>,
  observer: NormalizedObserver<Data, Error>,
  recovery: RetryCapability,
  selection: { readonly selectionFailed: boolean; readonly hasUsableSelection: boolean } = {
    selectionFailed: false,
    hasUsableSelection: false,
  },
): PageRequestOutcome<Data> {
  const { input, id } = declaration;

  if (input.kind === 'blocked') {
    return { kind: 'blocked', failures: input.failures };
  }

  if (input.kind === 'waiting') {
    return { kind: 'waiting', reason: input.reason, waitingFor: input.waitingFor };
  }

  if (input.kind === 'skipped') {
    if (declaration.requirement === 'optional') {
      return { kind: 'skipped', reason: input.reason };
    }

    if (declaration.purpose !== 'data') {
      return {
        kind: 'error',
        failure: { requestId: id, classification: 'contract' },
        presentation: 'error',
        recovery: NoRecovery,
      };
    }

    if (declaration.onSkipped === 'not-found') {
      return { kind: 'skipped', reason: input.reason, presentation: 'not-found' };
    }

    if (declaration.onSkipped?.kind === 'fallback') {
      return { kind: 'success', data: declaration.onSkipped.value, refresh: { kind: 'idle' } };
    }

    return {
      kind: 'error',
      failure: { requestId: id, classification: 'contract' },
      presentation: 'error',
      recovery: NoRecovery,
    };
  }

  if (declaration.purpose !== 'data' && observer.status === 'error') {
    return failureOutcome(declaration, observer.error, recovery);
  }

  if (observer.isPlaceholderData) {
    return {
      kind: 'waiting',
      reason: observerWaitReason(observer.fetchStatus),
      waitingFor: [id],
    };
  }

  if (selection.selectionFailed && observer.status === 'error') {
    return failureOutcome(declaration, observer.error, NoRecovery);
  }

  if (
    observer.status === 'success' ||
    selection.hasUsableSelection ||
    observer.data !== undefined
  ) {
    const refresh = refreshHealth(declaration, observer, recovery);

    // status:success is an observer guarantee, including select returning undefined.
    // The success status or the retained-data guard above establishes this value.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TS does not narrow a generic through the compound discriminant guard.
    return { kind: 'success', data: observer.data as Data, refresh };
  }

  if (observer.status === 'error') {
    return failureOutcome(declaration, observer.error, recovery);
  }

  return {
    kind: 'waiting',
    reason: observerWaitReason(observer.fetchStatus),
    waitingFor: [id],
  };
}

export function failureClassification<Data, Error>(
  declaration: QueryDeclaration<unknown, Data, Error>,
  error: Error,
): FailureClass {
  const outcome = failureOutcome(declaration, error, NoRecovery);
  return outcome.kind === 'error' ? outcome.failure.classification : 'unknown';
}
