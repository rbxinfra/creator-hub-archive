import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const claimItemsKey = 'rightsClient/incomingClaimItem';

export default function useIncomingClaimItem(accountId?: string, claimItemId?: string) {
  const response = useQuery({
    queryKey: [claimItemsKey, claimItemId],
    queryFn: async () => {
      return rightsClient.getIncomingClaimItem(accountId ?? '', claimItemId ?? '');
    },
    enabled: !!accountId && !!claimItemId,
  });

  const claimItem = response.data;
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { claimItem, ...response };
}
