import { useQuery, keepPreviousData } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const listClaimItemsKey = 'rightsClient/listClaimItemsPaginated';

const useListClaimItems = (
  accountId: string,
  pageSize: number,
  pageToken: string,
  status?: string,
) => {
  const statusFilter = status ? `status="${status.toLowerCase()}"` : '';
  const response = useQuery({
    queryKey: [listClaimItemsKey, accountId, pageSize, pageToken, statusFilter],
    queryFn: async () => {
      return rightsClient.listClaimItemsByAccount(accountId, pageSize, pageToken, statusFilter);
    },
    placeholderData: keepPreviousData,
  });

  return {
    claimItems: response.data?.claimItems ?? [],
    nextPageToken: response.data?.nextPageToken ?? '',
    // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
    ...response,
  };
};
export default useListClaimItems;
