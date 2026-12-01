import { useQuery } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import marketplaceSalesClient from '@modules/clients/marketplacesales';

export const CREATION_ACCESS_STALE_TIME_MS = 5 * 60 * 1000;

export const getCreationAccessQueryKey = (userId: number | undefined) =>
  ['creations', 'creationAccess', userId] as const;

const useCreationAccessMetadata = () => {
  const { status, user } = useAuthentication();
  const userId = status === 'success' ? user?.id : undefined;

  return useQuery({
    queryKey: getCreationAccessQueryKey(userId),
    queryFn: () => marketplaceSalesClient.checkCreationAccess(),
    enabled: userId != null,
    staleTime: CREATION_ACCESS_STALE_TIME_MS,
  });
};

export default useCreationAccessMetadata;
