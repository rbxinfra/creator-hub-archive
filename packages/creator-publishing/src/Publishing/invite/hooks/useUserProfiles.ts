import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAvatarHeadshotsQueryOptions } from '../../../queries/thumbnailQueries';
import { getUsersByIdsQueryOptions } from '../../../queries/usersQueries';
import type { UserProfile } from '../types';

/**
 * Resolves a set of user IDs into their Display Name, username, and avatar headshot URL.
 */
const useUserProfiles = (userIds: Array<number>) => {
  const {
    data: usersData,
    isLoading: isLoadingUsers,
    error: usersError,
    refetch: refetchUsers,
  } = useQuery(getUsersByIdsQueryOptions(userIds));

  // Headshots are decorative so we swallow errors. There's a fallback icon
  const { data: headshotsData } = useQuery(getAvatarHeadshotsQueryOptions(userIds));

  const profiles = useMemo<Array<UserProfile>>(() => {
    const headshotsByUserId = new Map(
      (headshotsData?.data ?? []).map((headshot) => [headshot.targetId, headshot.imageUrl]),
    );

    return (usersData?.data ?? [])
      .filter((user): user is typeof user & { id: number } => user.id != null)
      .map((user) => ({
        id: user.id,
        displayName: user.displayName,
        username: user.name,
        avatarHeadshotUrl: headshotsByUserId.get(user.id),
      }));
  }, [usersData, headshotsData]);

  return {
    data: profiles,
    isLoading: isLoadingUsers,
    error: usersError,
    refetch: refetchUsers,
  };
};

export default useUserProfiles;
