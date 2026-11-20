import type { DefaultError, QueryKey, UseQueryOptions } from '@tanstack/react-query';
import type { QueryDeclaration } from './internal/declaration';
import { useQueryRequest } from './internal/queryRuntime';
import type { RequestId, Requirement } from './shared';
import type {
  RequestPurpose,
  PermissionQueryPolicy,
  QueryPolicy,
  PageQueryRequest,
  SharedPageQueryHook,
} from './types/query';
import type { PageInput } from './types/request';

/** Permission overload supplies a concrete contextual type for decide and cannot be optional. */
export function usePageQuery<
  Input,
  QueryData,
  Error = DefaultError,
  Data = QueryData,
  Key extends QueryKey = QueryKey,
>(
  declaration: {
    readonly id: RequestId;
    readonly purpose: 'permission';
    readonly requirement: 'required';
    readonly input: PageInput<Input, 'required'>;
    readonly queryOptions: (
      input: Input,
    ) => Omit<UseQueryOptions<QueryData, Error, Data, Key>, 'notifyOnChangeProps' | 'queryHash'>;
  } & PermissionQueryPolicy<NoInfer<Data>, NoInfer<Error>>,
): PageQueryRequest<Data, 'required', 'permission'>;

/** Thin useQuery adapter. All generics infer from input/options and literal declaration fields. */
export function usePageQuery<
  Input,
  QueryData,
  Error = DefaultError,
  Data = QueryData,
  Key extends QueryKey = QueryKey,
  const R extends Requirement = Requirement,
  const P extends 'data' | 'access-prerequisite' = 'data' | 'access-prerequisite',
>(
  declaration: {
    readonly id: RequestId;
    readonly purpose: P;
    /** One static literal is required so body maps cannot lose a dynamically classified request. */
    readonly requirement: R & (Requirement extends R ? never : unknown);
    /** Required requests accept only required-strength dependencies. */
    readonly input: PageInput<Input, R extends 'required' ? 'required' : Requirement>;
    /** Normal queryOptions factory, invoked only for ready inputs. */
    readonly queryOptions: (
      input: Input,
    ) => Omit<UseQueryOptions<QueryData, Error, Data, Key>, 'notifyOnChangeProps' | 'queryHash'>;
  } & QueryPolicy<NoInfer<Data>, NoInfer<Error>, R, P>,
): PageQueryRequest<Data, R, P>;

export function usePageQuery<
  Input,
  QueryData,
  Error = DefaultError,
  Data = QueryData,
  Key extends QueryKey = QueryKey,
>(
  declaration: QueryDeclaration<Input, Data, Error> & {
    readonly queryOptions: (
      input: Input,
    ) => Omit<UseQueryOptions<QueryData, Error, Data, Key>, 'notifyOnChangeProps' | 'queryHash'>;
  },
): PageQueryRequest<Data, Requirement, RequestPurpose> {
  return useQueryRequest(declaration);
}

/**
 * Capture a domain queryOptions factory once and return a stable, typed React hook.
 * Define at module scope, assign to a use-prefixed name, and call unconditionally.
 * Sharing this hook shares a query definition, not a mounted observer or another data store.
 */
export function definePageQuery<
  Input,
  QueryData,
  Error = DefaultError,
  Data = QueryData,
  Key extends QueryKey = QueryKey,
>(definition: {
  readonly queryOptions: (
    input: Input,
  ) => Omit<UseQueryOptions<QueryData, Error, Data, Key>, 'notifyOnChangeProps' | 'queryHash'>;
}): SharedPageQueryHook<Input, Data, Error> {
  function useSharedQuery(binding: QueryDeclaration<Input, Data, Error>) {
    return useQueryRequest({ ...binding, queryOptions: definition.queryOptions });
  }
  // The runtime handles all policy variants; the public overloads enforce literal role/requirement pairs.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The implementation handles all policy variants; public overloads retain their literal requirements.
  return useSharedQuery as SharedPageQueryHook<Input, Data, Error>;
}

export type { PageInput, InputValue, PageRequestOutcome, PageDependency } from './types/request';

export type {
  RequestPurpose,
  ErrorDecision,
  PageErrorPolicy,
  RequiredSkipPolicy,
  RequiredQueryPolicy,
  OptionalQueryPolicy,
  PermissionQueryPolicy,
  QueryPolicy,
  PageQueryRequest,
  PagePaginationControls,
  PageInfiniteRequest,
  PageQueryBinding,
  SharedPageQueryHook,
  SharedPageInfiniteQueryHook,
} from './types/query';

export type {
  SectionWaitingProps,
  SectionFailureProps,
  SectionSkippedProps,
  SectionRenderers,
} from './types/section';

export type { StrictGateEvaluation, PageGateOutcome, PageGate } from './types/gate';

export type {
  ContentRequest,
  ContentRequests,
  AccessRequests,
  HookResults,
  RequestData,
  AccessData,
  PageStateProps,
  PageStateContext,
  AllowedPageContext,
  PageContentProps,
  PageBodyProps,
} from './types/content';

export { readyInput, skipInput, inputFrom, combineInputs } from './inputs';

export { usePageInfiniteQuery, definePageInfiniteQuery } from './infinite';

export { usePageGate } from './gate';

export { PageRequestSection } from './PageRequestSection';
export type {
  FailureClass,
  PageContext,
  PageFailure,
  RefreshHealth,
  RequestId,
  Requirement,
  RetryCapability,
  SkipReason,
  WaitReason,
} from './shared';
