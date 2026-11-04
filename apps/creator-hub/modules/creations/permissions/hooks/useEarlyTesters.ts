import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import developClient from '@modules/clients/develop';
import useGetAvatarHeadshots from '../../collaborators/hooks/useGetAvatarHeadshots';
import useGetUsersByIds from '../../collaborators/hooks/useGetUsersByIds';

const playtestersQueryKey = (universeId: number) => ['universePlaytesters', universeId];
const EMPTY_PLAYTESTER_IDS: number[] = [];

export type EarlyTesterProfile = {
  id: number;
  displayName: string;
  username: string;
  avatarHeadshotUrl?: string;
};

export const usePlaytesters = (universeId: number) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: playtestersQueryKey(universeId),
    queryFn: () => developClient.getPlaytesters(universeId),
  });

  return {
    playtesterIds: data?.playtesters ?? EMPTY_PLAYTESTER_IDS,
    isLoading,
    error,
    refetch,
  };
};

export const useRemovePlaytesters = (universeId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userIds: Array<number>) => developClient.removePlaytesters(universeId, userIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playtestersQueryKey(universeId) }),
  });
};

export const useEarlyTesterProfiles = (userIds: Array<number>) => {
  const { data: usersData, isLoading, error } = useGetUsersByIds(userIds);
  const { data: headshotsData } = useGetAvatarHeadshots(userIds);

  const profiles = useMemo<Array<EarlyTesterProfile>>(() => {
    const headshotsByUserId = new Map<number, string>();
    (headshotsData?.data ?? []).forEach((headshot) => {
      if (headshot.targetId && headshot.imageUrl) {
        headshotsByUserId.set(headshot.targetId, headshot.imageUrl);
      }
    });

    return (usersData?.data ?? [])
      .filter((user): user is typeof user & { id: number } => user.id != null)
      .map((user) => ({
        id: user.id,
        displayName: user.displayName ?? '',
        username: user.name ?? '',
        avatarHeadshotUrl: headshotsByUserId.get(user.id),
      }));
  }, [usersData, headshotsData]);

  return { data: profiles, isLoading, error };
};
