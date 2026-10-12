import { useMemo } from 'react';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import getTransactionPageUrl from '../utils/getTransactionPageUrl';

export default function useExperienceTransactionPageUrl(): string {
  const { gameDetails } = useCurrentGame();
  const creatorType = gameDetails?.creator?.type;
  const creatorId = gameDetails?.creator?.id;
  return useMemo(
    () => getTransactionPageUrl({ type: creatorType, id: creatorId }),
    [creatorType, creatorId],
  );
}
