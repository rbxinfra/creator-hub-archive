import { useQuery } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import developClient from '@modules/clients/develop';
import { getResponseFromError } from '@modules/clients/utils';

export const getUniverseConfigurationAccessQueryKey = (universeId: number | undefined) =>
  ['game', 'universeConfigurationAccess', universeId] as const;

/**
 * Re-checks universe configure access with the configuration request. Resolves true when the
 * request succeeds and false when it's denied with a 403; any other failure rejects. Nothing is
 * cached between page visits, so a user given configure access since the last check is picked up.
 */
export default function useUniverseConfigurationAccessQuery(
  universeId: number | undefined,
  { enabled }: { enabled: boolean },
) {
  return useQuery({
    queryKey: getUniverseConfigurationAccessQueryKey(universeId),
    queryFn: async () => {
      try {
        await developClient.getUniverseConfiguration(universeId ?? 0);
        return true;
      } catch (error) {
        if (getResponseFromError(error)?.status === StatusCodes.FORBIDDEN) {
          return false;
        }
        throw error;
      }
    },
    enabled: enabled && universeId != null,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}
