import type { InfiniteData, QueryKey, UseInfiniteQueryOptions } from '@tanstack/react-query';
import type { RequestId, Requirement } from '../shared';
import type { ErrorDecision, PageErrorPolicy, RequiredSkipPolicy } from '../types/query';
import type { PageInput } from '../types/request';

/** Internal policy superset; exported overloads enforce each legal combination. */
interface DeclarationPolicy<Input, Data, Error> {
  readonly id: RequestId;
  readonly requirement: Requirement;
  readonly input: PageInput<Input>;
  readonly onError?: PageErrorPolicy<Error>;
  readonly classifyError?: (error: Error) => ErrorDecision;
  readonly onSkipped?: RequiredSkipPolicy<Data>;
}

export interface PermissionDeclaration<Input, Data, Error> extends DeclarationPolicy<
  Input,
  Data,
  Error
> {
  readonly purpose: 'permission';
  readonly requirement: 'required';
  readonly decide: (data: Data) => boolean;
  readonly onDenied?: 'forbidden' | 'not-found';
}

export type QueryDeclaration<Input, Data, Error> =
  | (DeclarationPolicy<Input, Data, Error> & { readonly purpose: 'data' | 'access-prerequisite' })
  | PermissionDeclaration<Input, Data, Error>;

export interface InfiniteDeclaration<
  Input,
  QueryPage,
  Error,
  Data extends InfiniteData<unknown>,
  Key extends QueryKey,
  PageParam,
> extends DeclarationPolicy<Input, Data, Error> {
  readonly purpose: 'data';
  readonly queryOptions: (
    input: Input,
  ) => Omit<
    UseInfiniteQueryOptions<QueryPage, Error, Data, Key, PageParam>,
    'notifyOnChangeProps' | 'queryHash'
  >;
}

export const InertKey = 'barista-pages/inert';
