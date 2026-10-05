import { useQuery } from '@tanstack/react-query';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import listAll from '@modules/clients/utils/listAll';

export const creatorAcknowledgmentsQueryKey = [
  'creatorTransparency',
  'creatorAcknowledgments',
] as const;

const useCreatorAcknowledgments = (enabled: boolean) =>
  useQuery({
    queryKey: creatorAcknowledgmentsQueryKey,
    queryFn: async () => ({
      items: await listAll({
        api: (cursor) => creatorTransparencyClient.listCreatorAcknowledgments(cursor),
        getItems: (response) => response.items ?? [],
        getPageToken: (response) => response.nextCursor,
      }),
    }),
    staleTime: Infinity,
    enabled,
  });

export default useCreatorAcknowledgments;
