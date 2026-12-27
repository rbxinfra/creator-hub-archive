import type { PageFailure, RetryCapability, WaitReason } from '../shared';
import type { AccessRequests, ContentRequests } from '../types/content';
import type { PageGateOutcome } from '../types/gate';
import type { PageDependency, PageRequestOutcome } from '../types/request';
import {
  accessOutcomeFor,
  NoRecovery,
  recoveryFor,
  uniqueFailures,
  waitingReason,
} from './requestRuntime';

export type Readiness =
  | { readonly kind: 'ready' }
  | {
      readonly kind: 'waiting';
      readonly pendingIds: readonly string[];
      readonly reason: WaitReason;
    }
  | {
      readonly kind: 'error';
      readonly failures: readonly PageFailure[];
      readonly recovery: RetryCapability;
    }
  | {
      readonly kind: 'unavailable';
      readonly requestId: string;
      readonly presentation: 'forbidden' | 'not-found';
      readonly cause: 'disabled' | 'denied' | 'not-found';
    };

function failureRecovery(
  requests: AccessRequests | ContentRequests,
  failures: readonly PageFailure[],
): RetryCapability {
  const roots = uniqueFailures(failures);

  return recoveryFor(Object.values(requests), roots);
}

function failuresFrom(outcome: PageRequestOutcome<unknown>): readonly PageFailure[] {
  if (outcome.kind === 'error') {
    return [outcome.failure];
  }

  if (outcome.kind === 'blocked') {
    return outcome.failures;
  }

  return [];
}

/** Retained parent handles preserve terminal absence even when only a blocked child is exposed. */
function findNotFound(
  requests: readonly PageDependency<unknown>[],
): PageDependency<unknown> | undefined {
  const dependencies = [...requests];
  const visited = new Set<PageDependency<unknown>>();

  for (const request of dependencies) {
    if (visited.has(request)) {
      continue;
    }
    visited.add(request);

    const { outcome } = request;
    if (
      (outcome.kind === 'skipped' || outcome.kind === 'error') &&
      outcome.presentation === 'not-found'
    ) {
      return request;
    }

    if (outcome.kind === 'blocked') {
      dependencies.push(...(request.parents ?? []));
    }
  }

  return undefined;
}

function accessOutcome(request: AccessRequests[string], requests: AccessRequests): PageGateOutcome {
  if (request.kind === 'gate') {
    return request.outcome;
  }

  if (request.purpose === 'permission') {
    return (
      accessOutcomeFor(request) ?? {
        kind: 'error',
        failure: { requestId: request.id, classification: 'contract' },
        recovery: NoRecovery,
      }
    );
  }

  const { outcome } = request;

  switch (outcome.kind) {
    case 'success':
      return { kind: 'allowed' };
    case 'waiting':
      return { kind: 'waiting', reason: outcome.reason };
    case 'error':
      return outcome.presentation === 'not-found'
        ? { kind: 'denied', presentation: 'not-found' }
        : { kind: 'error', failure: outcome.failure, recovery: outcome.recovery };
    case 'blocked':
      return {
        kind: 'error',
        failure: outcome.failures[0] ?? { requestId: request.id, classification: 'contract' },
        recovery: failureRecovery(requests, outcome.failures),
      };
    case 'skipped':
      return {
        kind: 'error',
        failure: { requestId: request.id, classification: 'contract' },
        recovery: NoRecovery,
      };
    default:
      return outcome satisfies never;
  }
}

/** Pure reduction; optional observers never enter the initial body barrier. */
export function reduceContent(requests: ContentRequests): Readiness {
  const required = Object.values(requests).filter((request) => request.requirement === 'required');
  const absent = findNotFound(required);
  if (absent) {
    return {
      kind: 'unavailable',
      requestId: absent.id,
      presentation: 'not-found',
      cause: 'not-found',
    };
  }

  const failures = uniqueFailures(required.flatMap((request) => failuresFrom(request.outcome)));

  // Terminal outcomes take precedence over every still-pending independent sibling.
  for (const request of required) {
    const { outcome } = request;
    if (outcome.kind === 'error' || outcome.kind === 'blocked') {
      const roots =
        failures.length > 0
          ? failures
          : [{ requestId: request.id, classification: 'contract' as const }];
      return { kind: 'error', failures: roots, recovery: failureRecovery(requests, roots) };
    }

    if (outcome.kind === 'skipped') {
      return {
        kind: 'error',
        failures: [{ requestId: request.id, classification: 'contract' }],
        recovery: NoRecovery,
      };
    }
  }

  const waiting = required.filter((request) => request.outcome.kind === 'waiting');
  if (waiting.length > 0) {
    return {
      kind: 'waiting',
      pendingIds: waiting.map((request) => request.id),
      reason: waitingReason(
        waiting.map((request) =>
          request.outcome.kind === 'waiting' ? request.outcome.reason : 'request',
        ),
      ),
    };
  }

  return { kind: 'ready' };
}

/** Enablement presentation precedes permission/prerequisite presentation. */
export function reduceAccess(requests: AccessRequests): Readiness {
  const entries = Object.values(requests);

  for (const purpose of ['enablement', 'permission'] as const) {
    const relevant = entries.filter((request) =>
      purpose === 'enablement'
        ? request.purpose === 'enablement'
        : request.purpose !== 'enablement',
    );

    const outcomes = relevant.map((request) => ({
      id: request.id,
      outcome: accessOutcome(request, requests),
    }));

    const denied = outcomes.find((entry) => entry.outcome.kind === 'denied');
    if (denied?.outcome.kind === 'denied') {
      const request = relevant.find((entry) => entry.id === denied.id);
      return {
        kind: 'unavailable',
        requestId: denied.id,
        presentation: denied.outcome.presentation,
        cause:
          purpose === 'enablement'
            ? 'disabled'
            : request?.purpose === 'access-prerequisite'
              ? 'not-found'
              : 'denied',
      };
    }

    const absent = findNotFound(relevant.filter((request) => request.kind !== 'gate'));
    if (absent) {
      return {
        kind: 'unavailable',
        requestId: absent.id,
        presentation: 'not-found',
        cause: 'not-found',
      };
    }

    const normalizedById = new Map(outcomes.map((entry) => [entry.id, entry.outcome]));
    const failures = uniqueFailures(
      relevant.flatMap((request) => {
        if (request.kind !== 'gate' && request.outcome.kind === 'blocked') {
          return request.outcome.failures;
        }
        const outcome = normalizedById.get(request.id);
        return outcome?.kind === 'error' ? [outcome.failure] : [];
      }),
    );
    if (failures.length > 0) {
      const roots = uniqueFailures(failures);
      return { kind: 'error', failures: roots, recovery: failureRecovery(requests, roots) };
    }

    const waiting = outcomes.filter((entry) => entry.outcome.kind === 'waiting');
    if (waiting.length > 0) {
      return {
        kind: 'waiting',
        pendingIds: waiting.map((entry) => entry.id),
        reason: waitingReason(
          waiting.map((entry) =>
            entry.outcome.kind === 'waiting' ? entry.outcome.reason : 'prerequisite',
          ),
        ),
      };
    }
  }

  return { kind: 'ready' };
}
