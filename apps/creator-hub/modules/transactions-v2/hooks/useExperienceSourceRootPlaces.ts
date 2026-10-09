import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import gamesClient, { type GamesDetailsResponse } from '@modules/clients/games/games';
import type { TransactionSource } from '../types';
import type { ExperienceRootPlaceIds } from '../utils/transactionLinks';
import { parseThumbnailTargetId } from '../utils/transactionThumbnails';

const RootPlacesStaleTimeMs = 5 * 60 * 1000;
const NoRootPlaces: ExperienceRootPlaceIds = new Map();

export const experienceSourceRootPlacesQueryKey = (universeIds: readonly number[]) =>
  ['transactionExperienceSourceRootPlaces', universeIds] as const;

const getExperienceUniverseIds = (
  transactions: readonly { source: TransactionSource }[],
): number[] => {
  const universeIds = new Set<number>();
  transactions.forEach(({ source }) => {
    const universeId = source.kind === 'experience' ? parseThumbnailTargetId(source.id) : undefined;
    if (universeId !== undefined) {
      universeIds.add(universeId);
    }
  });
  return Array.from(universeIds).sort((left, right) => left - right);
};

const toRootPlaceIds = ({ data }: GamesDetailsResponse): ExperienceRootPlaceIds =>
  new Map(
    (data ?? []).flatMap(({ id, rootPlaceId }) =>
      id !== undefined && rootPlaceId !== undefined && rootPlaceId > 0
        ? [[id, rootPlaceId] as const]
        : [],
    ),
  );

/**
 * Root place IDs for the `experience` sources among `transactions`, keyed by universe ID.
 * Empty while loading or when the lookup fails, so those sources are left unlinked.
 */
const useExperienceSourceRootPlaces = (
  transactions: readonly { source: TransactionSource }[],
): ExperienceRootPlaceIds => {
  const universeIds = useMemo(() => getExperienceUniverseIds(transactions), [transactions]);
  const { data } = useQuery({
    queryKey: experienceSourceRootPlacesQueryKey(universeIds),
    queryFn: () => gamesClient.getDetails(universeIds),
    select: toRootPlaceIds,
    staleTime: RootPlacesStaleTimeMs,
    enabled: universeIds.length > 0,
  });
  return data ?? NoRootPlaces;
};

export default useExperienceSourceRootPlaces;
