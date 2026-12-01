import { useCallback } from 'react';
import { useHasSeenFeature } from '@modules/monetization-shared/feature-seen/useHasSeenFeature';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';

const FEATURE_KEY = 'matchmaking.playerRoutingTab';

/** The Player Routing tab's "New" badge shows until the creator opens the tab in that experience. */
const usePlayerRoutingNewBadge = () => {
  const { universeId } = useUniverseId();
  const { hasSeen, setHasSeen } = useHasSeenFeature({ featureKey: FEATURE_KEY, universeId });

  const dismiss = useCallback(() => setHasSeen(true), [setHasSeen]);

  return { isShown: !hasSeen, dismiss };
};

export default usePlayerRoutingNewBadge;
