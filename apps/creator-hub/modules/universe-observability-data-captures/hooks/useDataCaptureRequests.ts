import { useQuery } from '@tanstack/react-query';
import {
  dataCaptureRequestsQueryKey,
  useDataCaptureClientOrNull,
} from '../components/DataCaptureClientProvider';
import type { DataCaptureRequestRow } from '../types/dataCaptureRequest';

export type DataCaptureRequestsQueryState = {
  data: DataCaptureRequestRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
};

/**
 * Request list for the Data captures index. The page title and the Requests tab share one
 * cache entry when they use the same universe id. The query reads the client from
 * {@link DataCaptureClientProvider}; it stays idle until that provider is mounted.
 */
const useDataCaptureRequests = (universeId: number) => {
  const client = useDataCaptureClientOrNull();
  return useQuery({
    queryKey: dataCaptureRequestsQueryKey(universeId),
    enabled: client !== null && Number.isFinite(universeId) && universeId > 0,
    queryFn: (): Promise<DataCaptureRequestRow[]> => {
      if (client === null) {
        throw new Error('useDataCaptureRequests requires a DataCaptureClientProvider');
      }
      return client.listRequests(universeId);
    },
  });
};

export const isDataCaptureRequestListEmpty = ({
  data,
  isLoading,
  isError,
}: DataCaptureRequestsQueryState): boolean => !isLoading && !isError && (data?.length ?? 0) === 0;

export default useDataCaptureRequests;
