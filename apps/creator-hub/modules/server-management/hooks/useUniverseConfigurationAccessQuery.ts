import { queryOptions, useQuery } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import developClient from '@modules/clients/develop';
import { getResponseFromError } from '@modules/clients/utils';

export const getUniverseConfigurationAccessQueryKey = (universeId: number | undefined) =>
  ['serverManagement', 'universeConfigurationAccess', universeId] as const;

/**
 * Re-checks universe edit access with the configuration request. Resolves true when the request
 * succeeds and false when it's denied with a 403; any other failure rejects. Nothing is cached
 * between visits, so a user given edit access since the last check is picked up.
 */
export const getUniverseConfigurationAccessQueryOptions = (universeId: number | undefined) =>
  queryOptions({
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
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

/** Runs the access re-check once per mount. */
export default function useUniverseConfigurationAccessQuery(
  universeId: number | undefined,
  { enabled }: { enabled: boolean },
) {
  return useQuery({
    ...getUniverseConfigurationAccessQueryOptions(universeId),
    enabled: enabled && universeId != null,
  });
}
