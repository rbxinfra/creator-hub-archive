import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import localizationTableClient from '@modules/clients/localizationTables';

export const getAutoLocalizationTableQueryKey = (gameId: number) =>
  ['localization', 'autoLocalizationTable', gameId] as const;

// The endpoint gets or creates the table, so concurrent calls for a new game conflict and one
// fails with 500. Callers share one in-flight request per game instead.
const useFetchAutoLocalizationTable = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (gameId: number) =>
      queryClient.fetchQuery({
        queryKey: getAutoLocalizationTableQueryKey(gameId),
        queryFn: () => localizationTableClient.getAutoLocalizationTable({ gameId }),
        retry: false,
      }),
    [queryClient],
  );
};

export default useFetchAutoLocalizationTable;
