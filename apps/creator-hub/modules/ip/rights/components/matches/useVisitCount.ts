import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const useVisitCount = (accountId: string, matchId: string) => {
  const { data } = useQuery({
    queryKey: ['visit-count', accountId, matchId],
    queryFn: async () => {
      return rightsClient.getMatchVisitCount(accountId, matchId);
    },
    enabled: !!accountId && !!matchId,
  });
  return { visitCount: data?.visitCount ?? 0 };
};

export default useVisitCount;
