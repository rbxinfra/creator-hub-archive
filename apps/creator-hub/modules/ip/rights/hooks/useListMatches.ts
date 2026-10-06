import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

export const listMatchesKey = 'rightsClient/listMatchesPaginated';

const useListMatches = (accountId: string, pageSize: number, pageToken: string) => {
  const response = useQuery({
    queryKey: [listMatchesKey, accountId, pageSize, pageToken],
    queryFn: async () => {
      return rightsClient.listMatchesByAccount(accountId ?? '', pageSize, pageToken);
    },
    enabled: !!accountId,
  });

  return {
    matches: response.data?.matches ?? [],
    nextPageToken: response.data?.nextPageToken ?? '',
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
    ...response,
  };
};
export default useListMatches;
