import { useMemo } from 'react';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useIsContentUnderReview } from '../../hooks/useIsContentUnderReview';

export const useIsSequestrationStatusBannerOn = () => {
  const { gameDetails } = useCurrentGame();
  const rootPlaceId = gameDetails?.rootPlaceId;
  const { data, isLoading } = useIsContentUnderReview(
    rootPlaceId ? rootPlaceId.toString() : '',
    1,
    '',
  );

  const shouldShow = useMemo(() => {
    const isUnderReview = data?.isUnderReview;
    return !isLoading && !!isUnderReview;
  }, [isLoading, data]);

  return shouldShow;
};
