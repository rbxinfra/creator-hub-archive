/**
 * The package peers `@tanstack/react-query@^4.36.0 || ^5.0.0` because its
 * two host apps are on different majors and the peer React ranges of v4
 * and v5 do not overlap (v4: `^16.8 || ^17 || ^18`, v5: `^18 || ^19`), so
 * there is no single version that serves both. These are the only two
 * places the majors actually differ for our usage.
 */

/**
 * v5 renamed a mutation's in-flight flag from `isLoading` to `isPending`.
 * Both are declared optional so a result object from either major
 * structurally satisfies the parameter.
 */
export function isMutationBusy(mutation: { isPending?: boolean; isLoading?: boolean }): boolean {
  return mutation.isPending ?? mutation.isLoading ?? false;
}

/**
 * Composes cache invalidation in front of a caller-supplied `onSuccess`.
 *
 * v5 added a trailing `context` argument to the mutation callbacks, so the
 * handler's arity differs between majors. Inferring the argument tuple from
 * the caller's own handler and forwarding it verbatim keeps this correct
 * under either version's typings instead of hard-coding one arity.
 */
export function withInvalidation<TArgs extends unknown[]>(
  invalidate: () => Promise<unknown>,
  onSuccess?: (...args: TArgs) => unknown,
): (...args: TArgs) => Promise<void> {
  return async (...args: TArgs) => {
    await invalidate();
    await onSuccess?.(...args);
  };
}
