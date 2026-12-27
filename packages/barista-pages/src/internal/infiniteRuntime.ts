import { skipToken, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData, QueryKey, UseInfiniteQueryOptions } from '@tanstack/react-query';
import type { Requirement } from '../shared';
import type { PageInfiniteRequest } from '../types/query';
import type { PageDependency } from '../types/request';
import { createRecovery } from './actions';
import type { InfiniteDeclaration } from './declaration';
import { InertKey } from './declaration';
import { normalize, failureClassification } from './normalize';
import { NoRecovery, validateId } from './requestRuntime';

export function useInfiniteRequest<
  Input,
  QueryPage,
  Error,
  Data extends InfiniteData<unknown>,
  Key extends QueryKey,
  PageParam,
>(
  declaration: InfiniteDeclaration<Input, QueryPage, Error, Data, Key, PageParam>,
): PageInfiniteRequest<Data, Requirement> {
  validateId(declaration.id);

  const client = useQueryClient();
  const ready = declaration.input.kind === 'ready';

  // Same exact key and factory at runtime, including the typed page parameter.
  const factoryOptions =
    declaration.input.kind === 'ready'
      ? declaration.queryOptions(declaration.input.value)
      : undefined;

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Key widening preserves the domain key and the typed cursor; the inert branch performs no work.
  const options = factoryOptions as
    | UseInfiniteQueryOptions<QueryPage, Error, Data, QueryKey, PageParam>
    | undefined;

  const observer = useInfiniteQuery<QueryPage, Error, Data, QueryKey, PageParam>({
    ...options,
    queryKey: options?.queryKey ?? [InertKey, declaration.id],
    queryFn: ready ? (options?.queryFn ?? skipToken) : skipToken,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The inert observer never executes a query function; ready observers retain the original typed page parameter.
    initialPageParam: options?.initialPageParam as PageParam,
    getNextPageParam: options?.getNextPageParam ?? (() => undefined),
    enabled: ready,
    subscribed: ready,
    throwOnError: false,
    // Readiness needs status/error updates; cache lookup uses the domain key's hash function.
    notifyOnChangeProps: 'all',
    queryHash: undefined,
  });

  const query = client
    .getQueryCache()
    .find({ queryKey: options?.queryKey ?? [InertKey, declaration.id] });
  if (!query) {
    throw new Error('Missing infinite query observer');
  }

  const recovery = createRecovery(
    ready && observer.isError && !observer.isFetchNextPageError,
    observer.isFetching && !observer.isFetchingNextPage,
    () => observer.refetch({ cancelRefetch: false }),
  );

  const continuation = createRecovery(
    ready && !observer.isPlaceholderData && observer.hasNextPage,
    observer.isFetchingNextPage,
    () => observer.fetchNextPage({ cancelRefetch: false }),
  );

  let outcome = normalize(declaration, observer, recovery, {
    selectionFailed: observer.isError && observer.error !== query.state.error,
    hasUsableSelection: query.state.dataUpdateCount > 0,
  });

  if (
    outcome.kind === 'success' &&
    (outcome.data.pages.length === 0 ||
      outcome.data.pageParams.length !== outcome.data.pages.length)
  ) {
    outcome = {
      kind: 'error',
      failure: { requestId: declaration.id, classification: 'invalid-data' },
      presentation: 'error',
      recovery: NoRecovery,
    };
  }

  if (outcome.kind === 'success' && observer.isFetching) {
    outcome = {
      ...outcome,
      refresh: { kind: observer.isFetchingNextPage ? 'idle' : 'refreshing' },
    };
  } else if (outcome.kind === 'success' && observer.isFetchNextPageError) {
    outcome = { ...outcome, refresh: { kind: 'idle' } };
  }

  const initial: PageDependency<Data['pages'][number]> = {
    id: declaration.id,
    requirement: declaration.requirement,
    outcome: outcome.kind === 'success' ? { ...outcome, data: outcome.data.pages[0] } : outcome,
    parents: declaration.input.parents,
  };

  const request: PageInfiniteRequest<Data, Requirement> = {
    id: declaration.id,
    kind: 'infinite',
    purpose: 'data',
    requirement: declaration.requirement,
    outcome,
    parents: declaration.input.parents,
    initial,
    pagination: {
      hasNextPage: ready && outcome.kind === 'success' && observer.hasNextPage,
      isFetchingNextPage: ready && observer.isFetchingNextPage,
      nextPageError:
        ready && observer.isFetchNextPageError && !observer.isFetching
          ? {
              requestId: declaration.id,
              classification: failureClassification(declaration, observer.error),
            }
          : null,
      async fetchNextPage() {
        if (continuation.canRetry) {
          await continuation.retry();
        }
      },
    },
  };

  return request;
}
