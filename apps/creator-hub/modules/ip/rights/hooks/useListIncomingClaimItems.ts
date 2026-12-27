import { useQuery, keepPreviousData } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const listIncomingClaimItemsKey = 'rightsClient/listIncomingClaimItemsPaginated';

const useListIncomingClaimItems = (accountId: string, pageSize: number, pageToken: string) => {
  const response = useQuery({
    queryKey: [listIncomingClaimItemsKey, accountId, pageSize, pageToken],
    queryFn: async () => {
      return rightsClient.listIncomingClaimItems(accountId, true);
    },
    enabled: !!accountId,
    placeholderData: keepPreviousData,
  });

  return {
    claimItemGroups: response.data?.claimItemGroups ?? [],
    nextPageToken: response.data?.nextPageToken ?? '',
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
    ...response,
  };
};
export default useListIncomingClaimItems;
