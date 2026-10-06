import { useQuery, useQueryClient } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const claimItemsKey = 'rightsClient/claimItemByContent';

export default function useClaimItemsByContent(
  accountId?: string,
  contentType?: string,
  contentId?: string,
) {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [claimItemsKey, contentId] });
  };
  const response = useQuery({
    queryKey: [claimItemsKey, contentId],
    queryFn: async () => {
      return rightsClient.listClaimItemsByContent(
        accountId ?? '',
        contentType ?? '',
        contentId ?? '',
      );
    },
    enabled: !!accountId && !!contentType && !!contentId,
  });

  const claimItems = response.data?.claimItems ?? [];
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { claimItems, ...response, invalidate };
}
