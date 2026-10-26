import { useQuery, keepPreviousData } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const listClaimsKey = 'rightsClient/listClaimsPaginated';

const useListClaims = (accountId: string, pageSize: number, pageToken: string) => {
  const response = useQuery({
    queryKey: [listClaimsKey, pageSize, pageToken],
    queryFn: async () => {
      return rightsClient.listClaims(accountId ?? '', pageSize, pageToken);
    },
    placeholderData: keepPreviousData,
  });

  return {
    claims: response.data?.claims ?? [],
    nextPageToken: response.data?.nextPageToken ?? '',
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
    ...response,
  };
};
export default useListClaims;
