import { useCallback } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

export const getFreeTrialsPromotionBannerStorageKey = (universeId: number) =>
  `lastClosedFreeTrialsPromotionBanner.${universeId}`;

/**
 * Tracks dismissal of the free-trials promotion banner, persisted per universe
 * in localStorage. Stores the close epoch so future reopen logic can key off it;
 * today a dismissed banner stays closed.
 */
export function useFreeTrialsPromotionBanner(universeId: number) {
  const [bannerClosedTime, setBannerClosedTime] = useLocalStorage<number | null>(
    getFreeTrialsPromotionBannerStorageKey(universeId),
    null,
  );

  const isOpen = bannerClosedTime === null;

  const close = useCallback(() => {
    setBannerClosedTime(Date.now());
  }, [setBannerClosedTime]);

  return { isOpen, close } as const;
}
