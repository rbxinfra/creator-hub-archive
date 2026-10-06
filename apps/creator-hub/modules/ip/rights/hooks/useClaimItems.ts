import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const claimItemsKey = 'rightsClient/claimItems';

export default function useClaimItems(accountId?: string, claimId?: string) {
  const response = useQuery({
    queryKey: [claimItemsKey, claimId],
    queryFn: async () => {
      return rightsClient.listClaimItems(accountId ?? '', claimId ?? '');
    },
  });

  const claimItems = response.data?.claimItems ?? [];
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { claimItems, ...response };
}
