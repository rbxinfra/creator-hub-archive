import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cloudListDataStores } from '@modules/clients/openCloudV2';
import { loadCursorPage } from '@modules/data-stores-manager/common';
import { maxSearchResults } from '../constants';

const escapeFilterText = (text: string) => text.replaceAll('\\', '\\\\').replaceAll('"', '\\"');

// A page token only works with the same parameters as the page that returned it.
const listDataStoresPage = (universeId: number, prefix: string, pageToken?: string) =>
  cloudListDataStores({
    universeId: universeId.toString(),
    maxPageSize: maxSearchResults,
    pageToken,
    filter: prefix ? `id.startsWith("${escapeFilterText(prefix)}")` : undefined,
    showDeleted: false,
  });

export function useDataStoreNamesQuery(universeId: number, prefix: string) {
  return useQuery({
    queryKey: ['matchmaking', 'dataStoreNames', universeId, prefix],
    queryFn: async () => {
      // Pages leave out deleted data stores, so one can come back short or empty before the end.
      const { items } = await loadCursorPage(
        await listDataStoresPage(universeId, prefix),
        maxSearchResults,
        ({ dataStores = [] }) => dataStores.flatMap(({ id }) => (id ? [id] : [])),
        ({ nextPageToken }) => nextPageToken || null,
        (pageToken) => listDataStoresPage(universeId, prefix, pageToken),
      );
      return items.slice(0, maxSearchResults);
    },
    // Keep the last results in the list while the next search loads.
    placeholderData: keepPreviousData,
  });
}
