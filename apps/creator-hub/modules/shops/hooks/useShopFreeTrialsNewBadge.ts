import { useCallback } from 'react';
import { useHasSeenFeature } from '@modules/monetization-shared/feature-seen/useHasSeenFeature';

const FEATURE_KEY = 'personalizedShops.freeTrialsTab';

/**
 * "New" badge state for Free trials on shared surfaces
 */
export const useShopFreeTrialsNewBadge = (universeId: number | undefined) => {
  const { hasSeen, setHasSeen } = useHasSeenFeature({ featureKey: FEATURE_KEY, universeId });

  const dismiss = useCallback(() => setHasSeen(true), [setHasSeen]);

  return { isShown: !hasSeen, dismiss };
};
