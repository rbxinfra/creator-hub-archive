export default function withLocalStorage<T>(operation: (storage: Storage) => T): T | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return operation(window.localStorage);
  } catch {
    return null;
  }
}
