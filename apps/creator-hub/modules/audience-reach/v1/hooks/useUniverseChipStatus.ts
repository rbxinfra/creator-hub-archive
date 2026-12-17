import { useQuery } from '@tanstack/react-query';
import type { GetUniverseChipStatusResponse } from '@rbx/client-core-content-api/v1';
import coreContentClient from '@modules/clients/coreContent';
import { transientQueryRetry, transientQueryRetryDelay } from '../constants/audienceReachConstants';

const universeChipStatusQueryKey = (universeId: number) =>
  ['coreContent', 'universeChipStatus', universeId] as const;

/**
 * The same server-driven playability/audience status shown in the reach pill on the creations list.
 */
export const useUniverseChipStatus = (universeId: number) => {
  return useQuery({
    queryKey: universeChipStatusQueryKey(universeId),
    queryFn: (): Promise<GetUniverseChipStatusResponse> =>
      coreContentClient.coreContentGetUniverseChipStatus({ universeId }),
    enabled: !!universeId,
    retry: transientQueryRetry,
    retryDelay: transientQueryRetryDelay,
  });
};
