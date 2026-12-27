import { createRecovery } from './internal/actions';
import { NoRecovery, validateId, safeClass } from './internal/requestRuntime';
import type { RequestId } from './shared';
import type { StrictGateEvaluation, PageGateOutcome, PageGate } from './types/gate';

function gateOutcome(
  id: RequestId,
  evaluation: StrictGateEvaluation,
  onDenied: 'forbidden' | 'not-found',
): PageGateOutcome {
  if (evaluation.identity.length === 0) {
    return {
      kind: 'error',
      failure: { requestId: id, classification: 'contract' },
      recovery: NoRecovery,
    };
  }

  switch (evaluation.kind) {
    case 'pending':
      return { kind: 'waiting', reason: evaluation.reason };
    case 'error': {
      const recovery = evaluation.recovery;

      return {
        kind: 'error',
        failure: { requestId: id, classification: safeClass(evaluation.classification) },
        recovery: recovery.canRetry
          ? createRecovery(true, recovery.isRetrying, recovery.retry)
          : NoRecovery,
      };
    }
    case 'success':
      return evaluation.allowed ? { kind: 'allowed' } : { kind: 'denied', presentation: onDenied };
    default:
      return evaluation satisfies never;
  }
}

/** Normalize a strict host evaluation without constructing another read or flag cache. */
export function usePageGate(
  declaration: {
    readonly id: RequestId;
    readonly evaluation: StrictGateEvaluation;
  } & (
    | { readonly kind: 'enablement'; readonly onDenied?: 'not-found' }
    | { readonly kind: 'permission'; readonly onDenied?: 'forbidden' | 'not-found' }
  ),
): PageGate {
  validateId(declaration.id);
  const { id, evaluation } = declaration;

  return {
    id,
    kind: 'gate',
    purpose: declaration.kind,
    requirement: 'required',
    outcome: gateOutcome(
      id,
      evaluation,
      declaration.onDenied ?? (declaration.kind === 'enablement' ? 'not-found' : 'forbidden'),
    ),
  };
}
