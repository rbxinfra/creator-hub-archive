import { useQuery } from '@tanstack/react-query';
import coreContentClient from '@modules/clients/coreContent';

export const audienceReachQueryKey = (universeId: number) =>
  ['coreContent', 'audienceReach', universeId] as const;

type TUseUniverseAudienceReachOptions = {
  /** Lets a caller defer the request until the audience reach is needed. */
  enabled?: boolean;
};

export const useUniverseAudienceReach = (
  universeId: number,
  { enabled = true }: TUseUniverseAudienceReachOptions = {},
) =>
  useQuery({
    queryKey: audienceReachQueryKey(universeId),
    queryFn: () => coreContentClient.coreContentGetUniverseAudienceReach({ universeId }),
    enabled: enabled && universeId !== 0,
  });
