import type { FC, ReactNode } from 'react';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type DialogEventEmitter = {
  registerOnReset: (fn: () => void) => void;
  registerOnClear: (fn: () => void) => void;
  registerOnApply: (fn: () => void) => void;
  unregisterOnReset: (fn: () => void) => void;
  unregisterOnApply: (fn: () => void) => void;
  unregisterOnClear: (fn: () => void) => void;
};

function isArraySetDifferent<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) {
    return true;
  }
  const aSet = new Set(a);
  for (const item of b) {
    if (!aSet.has(item)) {
      return true;
    }
  }
  return false;
}

export function usePendingDialogState<T>(
  initial: T[],
  emitter?: DialogEventEmitter,
  onChangeSubmit?: (newValue: T[]) => void,
  overrideSignal?: T[],
): [T[], (newValue: T[]) => void] {
  const [current, setCurrent] = useState<T[]>(() => overrideSignal ?? initial);
  const [prevOverrideSignal, setPrevOverrideSignal] = useState<T[] | undefined>(overrideSignal);

  if (overrideSignal !== prevOverrideSignal) {
    setPrevOverrideSignal(overrideSignal);
    if (overrideSignal) {
      setCurrent(overrideSignal);
    }
  }

  useEffect(() => {
    const onReset = () => setCurrent(initial);
    const onApply = () => {
      if (!onChangeSubmit || !isArraySetDifferent(initial, current)) {
        return;
      }
      onChangeSubmit(current);
    };
    const onClear = () => setCurrent([]);
    if (emitter) {
      emitter.registerOnReset(onReset);
      emitter.registerOnApply(onApply);
      emitter.registerOnClear(onClear);
    }
    return () => {
      if (emitter) {
        emitter.unregisterOnReset(onReset);
        emitter.unregisterOnApply(onApply);
        emitter.unregisterOnClear(onClear);
      }
    };
  }, [current, initial, onChangeSubmit, emitter]);

  const setCurrentWrapper = useCallback(
    (newValue: T[]) => {
      setCurrent(newValue);
      if (!emitter && onChangeSubmit) {
        onChangeSubmit(newValue);
      }
    },
    [emitter, onChangeSubmit],
  );

  return [current, setCurrentWrapper];
}

export class DialogEventEmitterSource implements DialogEventEmitter {
  private onReset: Array<() => void> = [];

  private onClear: Array<() => void> = [];

  private onApply: Array<() => void> = [];

  registerOnReset(fn: () => void) {
    this.onReset.push(fn);
  }

  registerOnApply(fn: () => void) {
    this.onApply.push(fn);
  }

  registerOnClear(fn: () => void) {
    this.onClear.push(fn);
  }

  unregisterOnReset(fn: () => void) {
    this.onReset = this.onReset.filter((f) => f !== fn);
  }

  unregisterOnApply(fn: () => void) {
    this.onApply = this.onApply.filter((f) => f !== fn);
  }

  unregisterOnClear(fn: () => void) {
    this.onClear = this.onClear.filter((f) => f !== fn);
  }

  reset() {
    this.onReset.forEach((fn) => fn());
  }

  apply() {
    this.onApply.forEach((fn) => fn());
  }

  clear() {
    this.onClear.forEach((fn) => fn());
  }
}

export const FilterDrawerEventEmitterContext = createContext<DialogEventEmitter | undefined>(
  undefined,
);

export const FilterDrawerEventEmitterProvider: FC<{
  readonly emitter: DialogEventEmitter;
  readonly children: ReactNode;
}> = ({ emitter, children }) => (
  <FilterDrawerEventEmitterContext.Provider value={emitter}>
    {children}
  </FilterDrawerEventEmitterContext.Provider>
);

export const useFilterDrawerEventEmitterContext = (): DialogEventEmitter | undefined =>
  useContext(FilterDrawerEventEmitterContext);
