import { useMutation, useQuery } from '@tanstack/react-query';
import {
  dataCapturePublishedValuesQueryKey,
  dataCaptureRequestsQueryKey,
  useDataCaptureClient,
  useDataCaptureClientOrNull,
} from '../components/DataCaptureClientProvider';
import type { DataCaptureRequestRow, SaveDataCaptureRequest } from '../types/dataCaptureRequest';

export type DataCaptureRequestsQueryState = {
  data: DataCaptureRequestRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
};

/**
 * Request list for the Data captures index. The page title and the Requests tab share one
 * cache entry when they use the same universe id, so mounting more than one of them still makes
 * one read. Each mount refetches, including when the cache is still fresh, so the edit form can
 * wait for a read made after it opens. The query reads the client from
 * `DataCaptureClientProvider`; it stays idle until that provider is mounted.
 */
export const useGetDataCaptureRequests = (universeId: number) => {
  const client = useDataCaptureClientOrNull();
  return useQuery({
    queryKey: dataCaptureRequestsQueryKey(universeId),
    enabled: client !== null && Number.isFinite(universeId) && universeId > 0,
    refetchOnMount: 'always',
    queryFn: (): Promise<DataCaptureRequestRow[]> => {
      if (client === null) {
        throw new Error('useGetDataCaptureRequests requires a DataCaptureClientProvider');
      }
      return client.listRequests(universeId);
    },
  });
};

const isUniverseId = (universeId: number): boolean => Number.isFinite(universeId) && universeId > 0;

/**
 * Published keys for the create form. A key that is already published is rejected in the field
 * instead of at save time. The query refetches on mount and stays idle in edit mode. A load that
 * is still running or has failed leaves `keys` unset, so the field does not treat a key as taken.
 */
export const useGetPublishedDataCaptureKeys = (universeId: number, enabled = true) => {
  const client = useDataCaptureClientOrNull();
  const query = useQuery({
    queryKey: dataCapturePublishedValuesQueryKey(universeId),
    enabled: enabled && client !== null && isUniverseId(universeId),
    refetchOnMount: 'always',
    // The result is a Set. Structural sharing would rebuild it as a plain object.
    structuralSharing: false,
    queryFn: async (): Promise<ReadonlySet<string>> => {
      if (client === null) {
        throw new Error('useGetPublishedDataCaptureKeys requires a DataCaptureClientProvider');
      }
      const { entries } = await client.getPublishedValues(universeId);
      return new Set(Object.keys(entries ?? {}));
    },
  });
  return {
    keys: query.isSuccess ? query.data : undefined,
    isLoading: query.isLoading,
    isError: query.isError,
    isSuccess: query.isSuccess,
  };
};

export const isDataCaptureRequestListEmpty = ({
  data,
  isLoading,
  isError,
}: DataCaptureRequestsQueryState): boolean => !isLoading && !isError && (data?.length ?? 0) === 0;

/**
 * Saves one data capture request through the client in `DataCaptureClientProvider`. The provider
 * retries the steps that are safe to repeat and refreshes the request list after a save.
 */
export const useSaveDataCaptureRequest = (universeId: number) => {
  const client = useDataCaptureClient();
  return useMutation({
    mutationFn: (request: SaveDataCaptureRequest) => client.saveRequest(universeId, request),
  });
};

/**
 * Deletes one data capture request through the client in `DataCaptureClientProvider`. The
 * provider retries the steps that are safe to repeat and refreshes the request list after a delete.
 */
export const useDeleteDataCaptureRequest = (universeId: number) => {
  const client = useDataCaptureClient();
  return useMutation({
    mutationFn: (requestKey: string) => client.deleteRequest(universeId, requestKey),
  });
};
