import { keepPreviousData, useQuery } from '@tanstack/react-query';
import datastoresClient from '@modules/clients/datastores';
import { maxSearchResults } from '../constants';

export function useDataStoreNamesQuery(universeId: number, prefix: string) {
  return useQuery({
    queryKey: ['matchmaking', 'dataStoreNames', universeId, prefix],
    queryFn: async () => {
      const { datastores } = await datastoresClient.listDatastores(
        universeId,
        maxSearchResults,
        undefined,
        prefix || undefined,
      );
      return datastores.map(({ name }) => name);
    },
    // Keep the last results in the list while the next search loads.
    placeholderData: keepPreviousData,
  });
}
