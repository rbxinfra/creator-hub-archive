import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryKey, UseQueryOptions } from '@tanstack/react-query';
import type { Requirement } from '../shared';
import type { PageGateOutcome } from '../types/gate';
import type { RequestPurpose, PageQueryRequest } from '../types/query';
import type { PageRequestOutcome } from '../types/request';
import { createRecovery } from './actions';
import type { PermissionDeclaration, QueryDeclaration } from './declaration';
import { InertKey } from './declaration';
import { normalize } from './normalize';
import { NoRecovery, setAccessOutcome, validateId } from './requestRuntime';

export function useQueryRequest<Input, QueryData, Error, Data, Key extends QueryKey>(
  declaration: QueryDeclaration<Input, Data, Error> & {
    readonly queryOptions: (
      input: Input,
    ) => Omit<UseQueryOptions<QueryData, Error, Data, Key>, 'notifyOnChangeProps' | 'queryHash'>;
  },
): PageQueryRequest<Data, Requirement, RequestPurpose> {
  validateId(declaration.id);

  const client = useQueryClient();
  const ready = declaration.input.kind === 'ready';

  // The observer receives exactly the factory's key; widen its compile-time key only for the inert branch.
  const factoryOptions =
    declaration.input.kind === 'ready'
      ? declaration.queryOptions(declaration.input.value)
      : undefined;

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Key widening preserves the exact runtime factory/key and accommodates only the inert branch.
  const options = factoryOptions as UseQueryOptions<QueryData, Error, Data> | undefined;

  const observer = useQuery<QueryData, Error, Data>({
    ...options,
    queryKey: options?.queryKey ?? [InertKey, declaration.id],
    queryFn: ready ? (options?.queryFn ?? skipToken) : skipToken,
    enabled: ready,
    subscribed: ready,
    throwOnError: false,
    // Readiness needs status/error updates; cache lookup uses the domain key's hash function.
    notifyOnChangeProps: 'all',
    queryHash: undefined,
  });

  const query = client
    .getQueryCache()
    .find<QueryData, Error>({ queryKey: options?.queryKey ?? [InertKey, declaration.id] });
  if (!query) {
    throw new Error('Missing query observer');
  }

  const selectionFailed = observer.isError && observer.error !== query.state.error;
  const recovery = createRecovery(
    ready && observer.isError && !selectionFailed,
    observer.isFetching,
    () => observer.refetch({ cancelRefetch: false }),
  );

  const outcome = normalize(declaration, observer, recovery, {
    selectionFailed,
    hasUsableSelection: query.state.dataUpdateCount > 0,
  });

  const request: PageQueryRequest<Data, Requirement, RequestPurpose> = {
    id: declaration.id,
    kind: 'query',
    purpose: declaration.purpose,
    requirement: declaration.requirement,
    outcome,
    parents: declaration.input.parents,
  };

  if (declaration.purpose === 'permission') {
    setAccessOutcome(request, permissionOutcome(declaration, outcome));
  }

  return request;
}

/** Interpret the current observer selection, including cached/initial/manual success. */
function permissionOutcome<Data, Error>(
  declaration: PermissionDeclaration<unknown, Data, Error>,
  outcome: PageRequestOutcome<Data>,
): PageGateOutcome {
  if (outcome.kind === 'error') {
    if (outcome.presentation === 'not-found') {
      return { kind: 'denied', presentation: 'not-found' };
    }
    if (declaration.onError === undefined && declaration.input.kind !== 'skipped') {
      return { kind: 'denied', presentation: declaration.onDenied ?? 'forbidden' };
    }
    return { kind: 'error', failure: outcome.failure, recovery: outcome.recovery };
  }

  if (outcome.kind !== 'success') {
    return {
      kind: 'waiting',
      reason: outcome.kind === 'waiting' ? outcome.reason : 'prerequisite',
    };
  }

  try {
    const allowed = declaration.decide(outcome.data);
    return allowed
      ? { kind: 'allowed' }
      : { kind: 'denied', presentation: declaration.onDenied ?? 'forbidden' };
  } catch {
    return {
      kind: 'error',
      failure: { requestId: declaration.id, classification: 'contract' },
      recovery: NoRecovery,
    };
  }
}
