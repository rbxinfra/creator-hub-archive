import { skipToken, useQuery } from '@tanstack/react-query';
import friendsApiClient from '@modules/clients/friends';

const useGetUsersFriends = (userId?: number) => {
  return useQuery({
    queryKey: ['friends', userId],
    queryFn: userId ? () => friendsApiClient.getUsersFriends(userId) : skipToken,
  });
};

export default useGetUsersFriends;
