export function get<T>(key: string): T | null {
  try {
    const item = window.localStorage.getItem(key);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- untyped JSON from localStorage; callers name the stored shape with T
    return item ? (JSON.parse(item) as T) : null;
  } catch (error) {
    console.warn(`Error reading localStorage key “${key}”:`, error);
    return null;
  }
}

export function set<T>(key: string, value: T) {
  try {
    // Save to local storage
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Error setting localStorage key “${key}”:`, error);
  }
}
