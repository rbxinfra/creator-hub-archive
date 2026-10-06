import { useCallback, useMemo } from 'react';
import type { UseQueryOptions } from '@tanstack/react-query';
import { useQueries } from '@tanstack/react-query';
import type { ClaimItem } from '@rbx/client-rights/v1';
import { ClaimItemStatusEnum } from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';
import useListClaimItems from './useListClaimItems';

/**
 * useResolvedClaimItems polls claim items with a 'creating' status until they resolve to a new status
 * (e.g., Pending, Escalated). This prevents claims from appearing stuck in a
 * temporary loading state in the UI.
 */

const useResolvedClaimItems = (
  accountId: string,
  pageSize: number,
  pageToken: string,
  status?: string,
) => {
  const { claimItems, nextPageToken, isPending, isPlaceholderData, error } = useListClaimItems(
    accountId,
    pageSize,
    pageToken,
    status,
  );

  const getClaimItem = useCallback(
    async (item: ClaimItem): Promise<ClaimItem> => {
      if (!item.claimId || !item.id) {
        throw new Error('ClaimId or claimItemId does not exist');
      }
      return rightsClient.getClaimItem(accountId, item.claimId, item.id);
    },
    [accountId],
  );

  const claimItemQueries = useMemo(() => {
    return claimItems.map((item): UseQueryOptions<ClaimItem> => {
      const isCreating = item.status === ClaimItemStatusEnum.Creating;
      return {
        queryKey: ['claimItem', item.id],
        queryFn: () => getClaimItem(item),
        enabled: isCreating,
        refetchInterval: (query) => {
          const claimItemData = query.state.data;
          if (query.state.status !== 'success' || !claimItemData) {
            return 1000;
          }
          return claimItemData.status === ClaimItemStatusEnum.Creating ? 2000 : false;
        },
        initialData: item,
      };
    });
  }, [claimItems, getClaimItem]);

  const response = useQueries({
    queries: claimItemQueries,
    // combine helps stabilize response
    combine: (results) => {
      return {
        // oxlint-disable-next-line typescript/no-non-null-assertion -- every query sets initialData, so data is defined
        data: results.map((result) => result.data!),
        pending: results.some((result) => result.isPending),
      };
    },
  });

  return {
    displayItems: response.data,
    nextPageToken,
    isPending,
    isPlaceholderData,
    error,
  };
};
export default useResolvedClaimItems;
