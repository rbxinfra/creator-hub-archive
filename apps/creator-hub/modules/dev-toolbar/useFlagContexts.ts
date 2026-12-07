import { useMemo } from 'react';
import { useRouter } from 'next/router';
import type { FlagContexts } from '@rbx/dev-toolbar';
import { uninitializedUniverseId } from '@modules/miscellaneous/common/constants/commonConstants';
import { parseExperienceUniverseIdFromRouter } from '@modules/providers/game/parseExperienceUniverseIdFromRouter';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';

/** The universe (on experience routes) and group that the page's contextual flags evaluate for. */
export function useFlagContexts(): FlagContexts {
  const { pathname, query } = useRouter();
  const currentGroup = useCurrentGroup();
  return useMemo(() => {
    // Override UIs render in `_app`, outside `GameProvider`, so read the universe from the route.
    const universeId = parseExperienceUniverseIdFromRouter({ pathname, query });
    return {
      ...(universeId === uninitializedUniverseId ? {} : { universeId }),
      ...(currentGroup ? { groupId: currentGroup.id } : {}),
    };
  }, [currentGroup, pathname, query]);
}
