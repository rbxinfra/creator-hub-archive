import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useFlag, type TFlagContext } from '@rbx/flags';
import {
  getOverride,
  subscribeToOverrides,
  type TFlagItem,
  type TFlagMetadata,
} from '@rbx/flags/overrides';
import { evaluateFlagItem, flagKey, getValidOverride } from './flagItems';
import type { FlagContexts } from './types';

/** The flag's current local override, or `undefined` when none (or one of the wrong type). */
export function useLocalOverride<T, TValueType extends string>(
  metadata: TFlagMetadata<T, TValueType>,
): T | undefined;
export function useLocalOverride(metadata: TFlagMetadata): unknown {
  const getSnapshot = useCallback(
    () => getValidOverride(metadata, getOverride(metadata.namespace, metadata.name)),
    [metadata],
  );
  return useSyncExternalStore(subscribeToOverrides, getSnapshot, () => undefined);
}

/** Flags in `items` that currently have a valid local override, in `items` order. */
export function useOverriddenItems(items: readonly TFlagItem[]): TFlagItem[] {
  // A joined key string is a stable snapshot, so unrelated override changes don't re-render.
  const getSnapshot = useCallback(
    () =>
      items
        .filter(
          ({ metadata }) =>
            getValidOverride(metadata, getOverride(metadata.namespace, metadata.name)) !==
            undefined,
        )
        .map(({ metadata }) => flagKey(metadata))
        .join('\n'),
    [items],
  );
  const keys = useSyncExternalStore(subscribeToOverrides, getSnapshot, () => '');
  return useMemo(() => {
    const overridden = new Set(keys.split('\n'));
    return items.filter(({ metadata }) => overridden.has(flagKey(metadata)));
  }, [items, keys]);
}

/**
 * The flag's value on this page, re-evaluated when overrides or the flag's context change.
 * `null` until the first evaluation resolves, and again while a new context's value resolves.
 */
export function useFlagValue(item: TFlagItem, contexts?: FlagContexts): unknown {
  const { contextType } = item.metadata;
  // Only the flag's own context (a flag uses at most one), so `useFlag` discards a value resolved
  // for another universe or group. Flags without one get `{}`, which `useFlag` compares as none.
  const context: FlagContexts = {
    ...(contextType === 'universe' && contexts?.universeId !== undefined
      ? { universeId: contexts.universeId }
      : {}),
    ...(contextType === 'group' && contexts?.groupId !== undefined
      ? { groupId: contexts.groupId }
      : {}),
  };
  const evaluate = useCallback((own: FlagContexts) => evaluateFlagItem(item, own), [item]);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `context` has at most one key, as `TFlagContext` requires, or none for flags without a context.
  return useFlag(evaluate, context as TFlagContext).value;
}
