import { uniqueFailures, waitingReason } from './internal/requestRuntime';
import type { Requirement, SkipReason } from './shared';
import type { PageInput, InputValue, PageDependency } from './types/request';

/** Supply a complete input immediately; false, zero, null, and empty collections remain values. */
export function readyInput<Value>(value: Value): PageInput<Value, 'required'> {
  return { kind: 'ready', dependency: 'required', value };
}

/** Deliberate absence. Required consumers need an explicit onSkipped policy or raise a contract error. */
export function skipInput(reason: SkipReason): PageInput<never, 'required'> {
  return { kind: 'skipped', dependency: 'required', reason };
}

/** Project successful parent data; propagate waiting, blocked roots, and intentional skip otherwise. */
export function inputFrom<Data, R extends Requirement, Value>(
  parent: PageDependency<Data, R>,
  project: (data: Data) => Value,
): PageInput<Value, R> {
  const { outcome } = parent;
  const parents = [parent];

  switch (outcome.kind) {
    case 'success':
      return {
        kind: 'ready',
        dependency: parent.requirement,
        value: project(outcome.data),
        parents,
      };
    case 'error':
      return {
        kind: 'blocked',
        dependency: parent.requirement,
        failures: [outcome.failure],
        parents,
      };
    case 'blocked':
      return { ...outcome, dependency: parent.requirement, parents };
    case 'waiting':
      return { ...outcome, dependency: parent.requirement, parents };
    case 'skipped':
      return { kind: 'skipped', dependency: parent.requirement, reason: outcome.reason, parents };
    default:
      return outcome satisfies never;
  }
}

/** Combine only named inputs; one optional input makes the resulting dependency optional. */
export function combineInputs<
  const Inputs extends Readonly<Record<string, PageInput<unknown>>>,
  Value,
>(
  inputs: Inputs,
  project: (values: { readonly [K in keyof Inputs]: InputValue<Inputs[K]> }) => Value,
): PageInput<
  Value,
  'optional' extends Inputs[keyof Inputs]['dependency'] ? 'optional' : 'required'
> {
  const entries = Object.values(inputs);
  const parents = [...new Set(entries.flatMap((input) => input.parents ?? []))];
  const dependency = entries.some((input) => input.dependency === 'optional')
    ? 'optional'
    : 'required';
  const failures = uniqueFailures(
    entries.flatMap((input) => (input.kind === 'blocked' ? input.failures : [])),
  );

  let result: PageInput<Value>;

  if (failures.length > 0) {
    result = { kind: 'blocked', dependency, failures, parents };
  } else {
    const skipped = entries.find((input) => input.kind === 'skipped');
    const waiting = entries.filter((input) => input.kind === 'waiting');

    if (skipped?.kind === 'skipped') {
      result = { kind: 'skipped', dependency, reason: skipped.reason, parents };
    } else if (waiting.length > 0) {
      result = {
        kind: 'waiting',
        dependency,
        reason: waitingReason(waiting.map((input) => input.reason)),
        waitingFor: [...new Set(waiting.flatMap((input) => input.waitingFor))],
        parents,
      };
    } else {
      const values = Object.fromEntries(
        Object.entries(inputs).map(([key, input]) => [
          key,
          input.kind === 'ready' ? input.value : undefined,
        ]),
      );

      // Named keys and value types are preserved after every input was narrowed to ready.
      result = {
        kind: 'ready',
        dependency,
        parents,
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- A ready value exists for every named key; Object.fromEntries cannot preserve that mapped type.
        value: project(values as { readonly [K in keyof Inputs]: InputValue<Inputs[K]> }),
      };
    }
  }

  // Dependency strength follows the same predicate as the conditional return type.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The optional-strength predicate implements exactly this conditional return type.
  return result as PageInput<
    Value,
    'optional' extends Inputs[keyof Inputs]['dependency'] ? 'optional' : 'required'
  >;
}
