import type { TFlagMetadata } from '@rbx/flags/overrides';
import { useLocalStorage } from '@rbx/react-utilities';
import { flagKey } from './flagItems';

const RECENT_FLAGS_KEY = 'rbx-dev-toolbar:recent-flags';
const MAX_RECENTLY_CHANGED = 10;

/** Keys of the flags last changed in the toolbar, newest first; every panel shares the list. */
export function useRecentlyChangedFlags() {
  const [recentKeys, setRecentKeys] = useLocalStorage<string[]>(RECENT_FLAGS_KEY, []);
  return {
    recentKeys,
    recordFlagChange: (metadata: TFlagMetadata) => {
      const key = flagKey(metadata);
      // A listed flag keeps its spot, so changing it again doesn't move the row under the cursor.
      setRecentKeys((keys) =>
        keys.includes(key) ? keys : [key, ...keys].slice(0, MAX_RECENTLY_CHANGED),
      );
    },
    clearRecentlyChanged: () => setRecentKeys([]),
  };
}
