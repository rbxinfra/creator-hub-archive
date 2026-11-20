import type {
  DefaultError,
  InfiniteData,
  QueryKey,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query';
import type { InfiniteDeclaration } from './internal/declaration';
import { useInfiniteRequest } from './internal/infiniteRuntime';
import type { RequestId, Requirement } from './shared';
import type {
  RequiredQueryPolicy,
  OptionalQueryPolicy,
  PageInfiniteRequest,
  SharedPageInfiniteQueryHook,
} from './types/query';
import type { PageInput } from './types/request';

/** First-page readiness; factories retain TanStack's page/cursor inference and normal cache policy. */
export function usePageInfiniteQuery<
  Input,
  QueryPage,
  Error = DefaultError,
  Data extends InfiniteData<unknown> = InfiniteData<QueryPage>,
  Key extends QueryKey = QueryKey,
  PageParam = unknown,
  const R extends Requirement = Requirement,
>(
  declaration: {
    readonly id: RequestId;
    readonly requirement: R & (Requirement extends R ? never : unknown);
    readonly input: PageInput<Input, R extends 'required' ? 'required' : Requirement>;
    readonly queryOptions: (
      input: Input,
    ) => Omit<
      UseInfiniteQueryOptions<QueryPage, Error, Data, Key, PageParam>,
      'notifyOnChangeProps' | 'queryHash'
    >;
  } & (R extends 'optional'
    ? OptionalQueryPolicy<NoInfer<Error>>
    : RequiredQueryPolicy<NoInfer<Data>, NoInfer<Error>>),
): PageInfiniteRequest<Data, R>;

export function usePageInfiniteQuery<
  Input,
  QueryPage,
  Error = DefaultError,
  Data extends InfiniteData<unknown> = InfiniteData<QueryPage>,
  Key extends QueryKey = QueryKey,
  PageParam = unknown,
>(
  declaration: Omit<InfiniteDeclaration<Input, QueryPage, Error, Data, Key, PageParam>, 'purpose'>,
): PageInfiniteRequest<Data, Requirement> {
  return useInfiniteRequest({ ...declaration, purpose: 'data' });
}

/** Capture normal infiniteQueryOptions once; cache keys, cursor policy, and transport remain domain-owned. */
export function definePageInfiniteQuery<
  Input,
  QueryPage,
  Error = DefaultError,
  Data extends InfiniteData<unknown> = InfiniteData<QueryPage>,
  Key extends QueryKey = QueryKey,
  PageParam = unknown,
>(definition: {
  readonly queryOptions: (
    input: Input,
  ) => Omit<
    UseInfiniteQueryOptions<QueryPage, Error, Data, Key, PageParam>,
    'notifyOnChangeProps' | 'queryHash'
  >;
}): SharedPageInfiniteQueryHook<Input, Data, Error> {
  function useSharedInfiniteQuery(
    binding: Omit<
      InfiniteDeclaration<Input, QueryPage, Error, Data, Key, PageParam>,
      'queryOptions' | 'purpose'
    >,
  ) {
    return useInfiniteRequest({
      ...binding,
      purpose: 'data',
      queryOptions: definition.queryOptions,
    });
  }
  // As above, runtime variants preserve the literal requirement declared by each caller.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The implementation handles all infinite policy variants; public overloads retain literal requirements.
  return useSharedInfiniteQuery as SharedPageInfiniteQueryHook<Input, Data, Error>;
}
