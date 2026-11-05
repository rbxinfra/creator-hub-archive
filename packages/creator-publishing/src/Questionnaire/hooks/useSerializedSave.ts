import { useCallback, useEffect, useRef } from 'react';

interface QueuedSave<TValue> {
  value: TValue;
  settles: Array<(didSave: boolean) => void>;
}

/**
 * Runs saves of full snapshots one at a time, so the newest lands last. A newer value replaces one
 * still waiting, and both callers get its result. `onSavingChange` reports the start and the drain.
 */
const useSerializedSave = <TValue>(
  save: (value: TValue) => Promise<boolean>,
  onSavingChange?: (isSaving: boolean) => void,
): ((value: TValue) => Promise<boolean>) => {
  const saveRef = useRef(save);
  const onSavingChangeRef = useRef(onSavingChange);
  useEffect(() => {
    saveRef.current = save;
    onSavingChangeRef.current = onSavingChange;
  }, [onSavingChange, save]);

  const queuedRef = useRef<QueuedSave<TValue> | null>(null);
  const isRunningRef = useRef(false);

  const runQueue = useCallback(async () => {
    isRunningRef.current = true;
    onSavingChangeRef.current?.(true);
    let queued = queuedRef.current;
    while (queued) {
      queuedRef.current = null;
      let didSave = false;
      try {
        didSave = await saveRef.current(queued.value);
      } catch {
        // A rejected save fails only its own callers; the next one still runs.
      }
      queued.settles.forEach((settle) => settle(didSave));
      queued = queuedRef.current;
    }
    isRunningRef.current = false;
    onSavingChangeRef.current?.(false);
  }, []);

  return useCallback(
    (value: TValue) =>
      new Promise<boolean>((resolve) => {
        queuedRef.current = { value, settles: [...(queuedRef.current?.settles ?? []), resolve] };
        if (!isRunningRef.current) {
          void runQueue();
        }
      }),
    [runQueue],
  );
};

export default useSerializedSave;
