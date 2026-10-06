import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const claimItemsKey = 'rightsClient/useClaim';

export default function useClaim(claimId: string, accountId?: string) {
  const response = useQuery({
    queryKey: [claimItemsKey, claimId],
    queryFn: async () => {
      return rightsClient.getClaim(accountId ?? '', claimId);
    },
    enabled: !!accountId && !!claimId,
  });

  const claim = response.data;
  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { claim, ...response };
}
