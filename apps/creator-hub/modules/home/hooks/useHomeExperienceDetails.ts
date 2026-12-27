import { useMemo } from 'react';
import { CancelledError, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRobloxAuthentication } from '@rbx/auth';
import gamesClient, { type GameDetailResponse } from '@modules/clients/games/games';
import type { TCreator } from '../providers/CreatorProvider';

export type TExperienceDetails = GameDetailResponse & { id: number; fetchedAt: number };
type TDetailsById = Record<number, TExperienceDetails>;

const EXPERIENCE_DETAILS_REFRESH_INTERVAL = 60_000;

const getExperienceDetailsQueryKeys = (
  userId: number | undefined,
  { type, id }: TCreator,
  universeIds: number[] | undefined,
) => {
  const scope = ['homeExperienceDetails', userId, type, id] as const;
  return {
    snapshot: [...scope, 'lastResult'] as const,
    batch: [...scope, universeIds] as const,
  };
};

const getExperienceDetails = async (universeIds: number[]) => {
  const { data = [] } = await gamesClient.getDetails(universeIds);
  const fetchedAt = Date.now();
  const details: TDetailsById = {};
  for (const experience of data) {
    const id = experience.id ?? 0;
    details[id] = { ...experience, id, fetchedAt };
  }
  return details;
};

const useHomeExperienceDetails = (context: TCreator, visibleExperienceIds: number[] | null) => {
  const { user } = useRobloxAuthentication();
  const queryClient = useQueryClient();
  const universeIds = useMemo(
    () => visibleExperienceIds?.filter((id) => id !== 0),
    [visibleExperienceIds],
  );
  const keys = getExperienceDetailsQueryKeys(user?.id, context, universeIds);

  // Keep the latest response for this creator as the carousel's requested IDs change.
  const { data: snapshot } = useQuery<TDetailsById>({
    queryKey: keys.snapshot,
    queryFn: skipToken,
  });
  const { isEnabled, isPending } = useQuery({
    queryKey: keys.batch,
    queryFn: universeIds?.length
      ? async ({ queryKey, signal }) => {
          // An offline-paused query can resume after the carousel switches to a different batch.
          if (!queryClient.getQueryCache().find({ queryKey, exact: true })?.isActive()) {
            throw new CancelledError();
          }
          const details = await getExperienceDetails(universeIds);
          if (!signal.aborted) {
            queryClient.setQueryData(keys.snapshot, details);
          }
          return details;
        }
      : skipToken,
    refetchInterval: EXPERIENCE_DETAILS_REFRESH_INTERVAL,
    refetchIntervalInBackground: false,
    // Refresh on return if a minute has passed since the last attempt completed.
    refetchOnWindowFocus: ({ state }) =>
      Date.now() - Math.max(state.dataUpdatedAt, state.errorUpdatedAt) >=
      EXPERIENCE_DETAILS_REFRESH_INTERVAL,
    refetchOnReconnect: false,
  });

  const data = useMemo(() => {
    if (!snapshot || !universeIds?.length) {
      return undefined;
    }
    return Object.fromEntries(
      universeIds.flatMap((id) => {
        const details = snapshot[id];
        return details ? [[id, details]] : [];
      }),
    );
  }, [snapshot, universeIds]);

  return { data, isInitialRequestPending: isEnabled && isPending };
};

export default useHomeExperienceDetails;
