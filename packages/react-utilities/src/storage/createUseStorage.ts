import type { Dispatch, SetStateAction } from 'react';
import { useEffect, useState, useCallback, useRef } from 'react';
import useEventCallback from '../useEventCallback';

export type SetValue<T> = Dispatch<SetStateAction<T>>;

type StorageChangeDetail<T> = { key: string; newValue: T };

// Adapted from https://usehooks.com/uselocalstorage
// Modified to be a factory so this can be used for both localStorage and sessionStorage
const createUseStorage = <T>(getStorage: () => Storage, eventName: string) => {
  return (key: string, initialValue: T): [T, SetValue<T>] => {
    // Get from backingStorage then
    // parse stored json or return initialValue
    const initialValueRef = useRef(initialValue);
    const readValue = useCallback((): T => {
      // Prevent build error "window is undefined" but keep implementation working
      if (typeof window === 'undefined') {
        return initialValueRef.current;
      }

      try {
        const item = getStorage().getItem(key);
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- stored JSON is untyped
        return item ? (JSON.parse(item) as T) : initialValueRef.current;
      } catch (error) {
        console.warn(`Error reading backingStorage (eventName: ${eventName}) key “${key}”:`, error);
        return initialValueRef.current;
      }
    }, [key]);

    // State to store our value
    // Pass initial state function to useState so logic is only executed once
    const [storedValue, setStoredValue] = useState<T>(() => readValue());

    useEffect(() => {
      setStoredValue(readValue);
    }, [readValue]);

    // Return a wrapped version of useState's setter function that ...
    // ... persists the new value to backingStorage.
    const setValue: SetValue<T> = useEventCallback((value) => {
      // Prevent build error "window is undefined" but keeps working
      if (typeof window === 'undefined') {
        console.warn(
          `Tried setting backingStorage (eventName: ${eventName}) key “${key}” even though environment is not a client`,
        );
      }

      try {
        // Allow value to be a function so we have the same API as useState
        // `typeof` doesn't narrow `SetStateAction<T>`, since `T` itself could be a function.
        // oxlint-disable-next-line unicorn/no-instanceof-builtins
        const newValue = value instanceof Function ? value(storedValue) : value;

        const stringifiedNewValue = JSON.stringify(newValue);
        const previousValue = getStorage().getItem(key);

        if (stringifiedNewValue !== previousValue) {
          // Save to backingStorage
          getStorage().setItem(key, stringifiedNewValue);

          // Save state
          setStoredValue(newValue);

          // We dispatch a custom event so every hook is notified
          window.dispatchEvent(
            new CustomEvent<StorageChangeDetail<T>>(eventName, {
              detail: {
                key,
                newValue,
              },
            }),
          );
        }
      } catch (error) {
        console.warn(`Error setting backingStorage (eventName: ${eventName}) key “${key}”:`, error);
      }
    });

    useEffect(() => {
      const handleStorageChangeInThisWindow = (event: Event) => {
        if (!(event instanceof CustomEvent)) {
          return;
        }
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- dispatched by `setValue` above
        const { key: changedKey, newValue } = event.detail as StorageChangeDetail<T>;
        if (changedKey === key) {
          setStoredValue(newValue);
        }
      };

      const handleStorageChangeInAnotherWindow = (event: StorageEvent) => {
        const { key: changedKey, newValue } = event;
        if (event.storageArea === getStorage() && changedKey === key) {
          // A removed key arrives as `null`, which parses to `null` as before.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- stored JSON is untyped
          const value = JSON.parse(newValue ?? 'null') as T;
          setStoredValue(value);
        }
      };

      // this only works for other documents, not the current one
      window.addEventListener('storage', handleStorageChangeInAnotherWindow);

      // this is a custom event, setValue
      window.addEventListener(eventName, handleStorageChangeInThisWindow);

      return () => {
        window.removeEventListener('storage', handleStorageChangeInAnotherWindow);
        window.removeEventListener(eventName, handleStorageChangeInThisWindow);
      };
    }, [key]);

    return [storedValue, setValue];
  };
};

export default createUseStorage;
