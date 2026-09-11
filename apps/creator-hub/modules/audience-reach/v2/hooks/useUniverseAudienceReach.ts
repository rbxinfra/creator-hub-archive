import { useQuery } from '@tanstack/react-query';
import coreContentClient from '@modules/clients/coreContent';

export const audienceReachQueryKey = (universeId: number) =>
  ['coreContent', 'audienceReach', universeId] as const;

export const useUniverseAudienceReach = (universeId: number) =>
  useQuery({
    queryKey: audienceReachQueryKey(universeId),
    queryFn: () => coreContentClient.coreContentGetUniverseAudienceReach({ universeId }),
    enabled: universeId !== 0,
  });
