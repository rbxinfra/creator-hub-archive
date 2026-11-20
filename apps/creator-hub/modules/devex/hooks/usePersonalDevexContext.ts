import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useGroups } from '@modules/providers/groups/GroupsProvider';

export default function usePersonalDevexContext(): boolean {
  const { replace } = useRouter();
  const { currentGroup, isFetched, setCurrentGroup } = useGroups();
  // Restore saved context once so later workspace choices are preserved.
  const hasRestoredInitialContext = useRef(false);

  useEffect(() => {
    if (!isFetched) {
      return;
    }

    if (!hasRestoredInitialContext.current) {
      if (currentGroup) {
        setCurrentGroup(null);
      } else {
        hasRestoredInitialContext.current = true;
      }
      return;
    }

    if (currentGroup) {
      replace('/dashboard/creations').catch(() => undefined);
    }
  }, [currentGroup, isFetched, replace, setCurrentGroup]);

  return isFetched && !currentGroup;
}
