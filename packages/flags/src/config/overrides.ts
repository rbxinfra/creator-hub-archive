import type { z } from 'zod';
import type { overrideResponseSchema } from '../schema';
import withLocalStorage from '../utils/withLocalStorage';

declare global {
  interface Window {
    rbxFlags: {
      set: (namespace: string, name: string, value: unknown) => void;
      clear: () => void;
      delete: (namespace: string, name: string) => void;
    };
  }
}

export type TServerOverrides = z.infer<typeof overrideResponseSchema>['override'];

const EVENT_NAME = 'flags-override';
const STORAGE_PREFIX = 'flags';

function formatStorageKey(namespace: string, name: string): string {
  return [STORAGE_PREFIX, namespace, name].join(':');
}

export const INITIAL_VERSION = 0;
let version = INITIAL_VERSION;

export function getVersion(): number {
  return version;
}

function emit(): void {
  version += 1;
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key?.startsWith(`${STORAGE_PREFIX}:`)) {
    emit();
  }
}

export function subscribe(callback: () => void): () => void {
  window.addEventListener('storage', handleStorageEvent);
  window.addEventListener(EVENT_NAME, callback);

  return () => {
    window.removeEventListener('storage', handleStorageEvent);
    window.removeEventListener(EVENT_NAME, callback);
  };
}

export function getOverride(namespace: string, name: string): unknown {
  const raw = withLocalStorage((storage) => storage.getItem(formatStorageKey(namespace, name)));
  if (raw === null) {
    return undefined;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function register(serverOverrides?: TServerOverrides): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.rbxFlags = {
    set(namespace: string, name: string, value: unknown) {
      const changed = withLocalStorage((storage) => {
        const key = formatStorageKey(namespace, name);
        const newValue = JSON.stringify(value);

        if (storage.getItem(key) === newValue) {
          return false;
        }

        storage.setItem(key, newValue);
        return true;
      });
      if (changed) {
        emit();
      }
    },
    clear() {
      const keys =
        withLocalStorage((storage) =>
          Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(
            (key): key is string => key != null && key.startsWith(`${STORAGE_PREFIX}:`),
          ),
        ) ?? [];

      let changed = false;
      keys.forEach((key) => {
        if (withLocalStorage((storage) => storage.removeItem(key)) !== null) {
          changed = true;
        }
      });

      if (changed) {
        emit();
      }
    },
    delete(namespace: string, name: string) {
      const changed = withLocalStorage((storage) => {
        const key = formatStorageKey(namespace, name);

        if (storage.getItem(key) === null) {
          return false;
        }

        storage.removeItem(key);
        return true;
      });
      if (changed) {
        emit();
      }
    },
  };

  serverOverrides?.forEach(({ namespace, flags }) => {
    Object.entries(flags).forEach(([name, value]) => {
      withLocalStorage((storage) =>
        storage.setItem(formatStorageKey(namespace, name), JSON.stringify(value)),
      );
    });
  });

  // Existing useFlag subscribers may have resolved server values before
  // asynchronous override authorization completed. Notify them to re-read
  // any persisted overrides as soon as override support becomes available.
  emit();
}
