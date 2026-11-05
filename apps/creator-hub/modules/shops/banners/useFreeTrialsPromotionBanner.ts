import { useCallback } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import { useGetShopFeatureEligibility } from '../queries/useGetShopFeatureEligibility';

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

/**
 * Resolves whether the free-trials promotion banner currently occupies its slot:
 * the creator must be eligible for pass trials and the banner not dismissed yet.
 * Undefined while eligibility is loading.
 */
export function useIsFreeTrialsPromotionBannerShown(universeId: number): boolean | undefined {
  const { data: isGamePassTrialsEnabled, isPending } = useGetShopFeatureEligibility({
    select: (data) => data.isGamePassTrialsEnabled ?? false,
  });
  const { isOpen } = useFreeTrialsPromotionBanner(universeId);

  if (isPending) {
    return undefined;
  }

  return !!isGamePassTrialsEnabled && isOpen;
}
