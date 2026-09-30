import { useQuery } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import ageVerificationClient from '@modules/clients/ageVerification';

export const getIsOwnerAgeVerifiedQueryKey = (userId?: number) =>
  ['permissions.earlyTesters.isOwnerAgeVerified', userId ?? ''] as const;

/**
 * Whether the current user has completed Roblox's platform-wide age verification.
 */
export function useIsOwnerAgeVerified() {
  const { user } = useAuthentication();
  const userId = user?.id;

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: getIsOwnerAgeVerifiedQueryKey(userId),
    enabled: userId != null,
    queryFn: async () => {
      const response = await ageVerificationClient.isUserAgeVerified();
      return response.isVerified === true;
    },
  });

  return {
    isOwnerAgeVerified: data ?? null,
    isPending,
    isError,
    refetch,
  };
}
