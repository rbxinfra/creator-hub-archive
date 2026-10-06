import { useQuery } from '@tanstack/react-query';
import type { LookDetailV2 } from '@rbx/client-look-api/v1';
import lookClient from './look';

export type { LookDetailV2 };

export type TUseAvatarLooksInfiniteQueryArgs = {
  curatorUserId: string;
  pageSize: number;
  enabled: boolean;
};

function lookDetailQueryOptions(lookId: string) {
  return {
    queryKey: ['look-detail', lookId],
    queryFn: () => lookClient.getLookDetail(lookId),
  };
}

export function useLookDetailQuery(
  lookId: string,
  options?: { enabled?: boolean; gcTime?: number },
) {
  return useQuery({
    ...lookDetailQueryOptions(lookId),
    ...options,
  });
}
