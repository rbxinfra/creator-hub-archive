import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const disputeKey = 'rightsClient/disputeByClaimItem';

export default function useDisputeByClaimItem(accountId?: string, claimItemId?: string) {
  const response = useQuery({
    queryKey: [disputeKey, claimItemId, accountId],
    queryFn: async () => {
      return rightsClient.getDisputeByClaimItem(accountId ?? '', claimItemId ?? '');
    },
    enabled: !!accountId && !!claimItemId,
  });

  const dispute = response.data;
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { dispute, ...response };
}
