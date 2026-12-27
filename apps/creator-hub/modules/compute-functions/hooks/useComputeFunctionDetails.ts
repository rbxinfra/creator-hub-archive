import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getComputeFunctionDetails } from '../clients/computeFunctionsClient';
import type { ComputeFunctionListItem } from '../types/ComputeFunction';
import {
  getComputeFunctionDetailsQueryKey,
  getComputeFunctionsQueryKey,
} from './useComputeFunctions';

/** Name and latest version of a compute function, seeded from the list page's cache. */
const useComputeFunctionDetails = (universeId: number | undefined, assetId: number | undefined) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: getComputeFunctionDetailsQueryKey(assetId),
    queryFn: () => getComputeFunctionDetails(assetId ?? 0),
    initialData: () => {
      const cached = queryClient
        .getQueryData<ComputeFunctionListItem[]>(getComputeFunctionsQueryKey(universeId))
        ?.find((item) => item.assetId === assetId);
      return cached ? { name: cached.name, version: cached.version } : undefined;
    },
    enabled: assetId != null,
  });
};

export default useComputeFunctionDetails;
