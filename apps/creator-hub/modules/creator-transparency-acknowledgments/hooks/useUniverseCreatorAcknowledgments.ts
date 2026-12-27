import { useQuery } from '@tanstack/react-query';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import listAll from '@modules/clients/utils/listAll';

export const getUniverseCreatorAcknowledgmentsQueryKey = (universeId: number) =>
  ['creatorTransparency', 'universeCreatorAcknowledgments', universeId] as const;

const useUniverseCreatorAcknowledgments = (universeId: number, enabled: boolean) =>
  useQuery({
    queryKey: getUniverseCreatorAcknowledgmentsQueryKey(universeId),
    queryFn: async () => ({
      items: await listAll({
        api: (cursor) =>
          creatorTransparencyClient.listUniverseCreatorAcknowledgments(universeId, cursor),
        getItems: (response) => response.items ?? [],
        getPageToken: (response) => response.nextCursor,
      }),
    }),
    staleTime: Infinity,
    enabled,
  });

export default useUniverseCreatorAcknowledgments;
