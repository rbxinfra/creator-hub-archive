import { useCallback, useState } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

/**
 * Whether a one-time coachmark has been seen, remembered in localStorage.
 * Dismissal also sticks for the current visit when the storage write fails,
 * for example when storage is blocked or full.
 */
const useCoachmarkSeen = (storageKey: string): [boolean, () => void] => {
  const [hasSeenStored, setHasSeenStored] = useLocalStorage(storageKey, false);
  const [isDismissed, setIsDismissed] = useState(false);

  const markSeen = useCallback(() => {
    setIsDismissed(true);
    setHasSeenStored(true);
  }, [setHasSeenStored]);

  return [hasSeenStored || isDismissed, markSeen];
};

export default useCoachmarkSeen;
