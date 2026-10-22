import { useQuery } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import { CreatorHomeClient } from '@modules/clients/creatorHome';

const userScreenQueryKey = ['creatorHome', 'userScreen'] as const;

function useGetUserScreen() {
  const { user, status } = useAuthentication();
  const userId = status === 'success' ? user?.id : undefined;

  return useQuery({
    queryKey: [...userScreenQueryKey, userId],
    queryFn: ({ signal }) => CreatorHomeClient.userScreenApi.userScreenListUserScreen({ signal }),
    enabled: userId !== undefined,
  });
}

export default useGetUserScreen;
