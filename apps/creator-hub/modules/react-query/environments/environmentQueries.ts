import { useQuery } from '@tanstack/react-query';
import { getEnvironment } from '@modules/clients/openCloudV2';

export default function useEnvironment(
  gameId: string | undefined,
  environmentId: string | undefined,
) {
  return useQuery({
    queryKey: ['environment', gameId, environmentId],
    queryFn: async () => {
      if (!gameId || !environmentId) {
        return null;
      }
      return getEnvironment(gameId, environmentId);
    },
    enabled: Boolean(gameId && environmentId),
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}
