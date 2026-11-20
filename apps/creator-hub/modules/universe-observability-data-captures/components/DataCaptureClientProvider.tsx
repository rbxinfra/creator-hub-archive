import React, { type FunctionComponent, useCallback, useContext, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { DataCaptureApiClient } from '../clients/dataCaptureApiClient';
import type { CaptureObject, CaptureQueryRequest } from '../types/dataCapture';
import type { DataCaptureRequestRow } from '../types/dataCaptureRequest';
import { parseDataCaptureRepository } from '../utils/parseDataCaptureRepository';

export const DATA_CAPTURE_REQUESTS_QUERY_KEY = ['data-capture-requests'] as const;
export const DATA_CAPTURES_QUERY_KEY = ['data-captures'] as const;

export const dataCaptureRequestsQueryKey = (universeId: number) =>
  [...DATA_CAPTURE_REQUESTS_QUERY_KEY, universeId] as const;

export const dataCapturesQueryKey = (universeId: number, request: CaptureQueryRequest) =>
  [...DATA_CAPTURES_QUERY_KEY, universeId, request] as const;

export const DATA_CAPTURE_ENGINE_VERSIONS_QUERY_KEY = ['data-capture-engine-versions'] as const;

export const dataCaptureEngineVersionsQueryKey = (universeId: number, placeId: number) =>
  [...DATA_CAPTURE_ENGINE_VERSIONS_QUERY_KEY, universeId, placeId] as const;

const isUniverseId = (universeId: number | undefined): universeId is number =>
  universeId != null && Number.isFinite(universeId) && universeId > 0;

export type DataCaptureClient = {
  listRequests: (universeId: number | undefined) => Promise<DataCaptureRequestRow[]>;
  startCollection: (universeId: number, requestKey: string) => Promise<void>;
  stopCollection: (universeId: number, requestKey: string) => Promise<void>;
  deleteRequest: (universeId: number, requestKey: string) => Promise<void>;
  queryCaptures: (universeId: number, request: CaptureQueryRequest) => Promise<CaptureObject[]>;
  listEngineVersions: (universeId: number, placeId: number) => Promise<string[]>;
};

export const DataCaptureClientContext = React.createContext<DataCaptureClient | null>(null);

/** Returns the client inside a provider, otherwise `null`. Query hooks no-op when it is null. */
export const useDataCaptureClientOrNull = (): DataCaptureClient | null =>
  useContext(DataCaptureClientContext);

export const useDataCaptureClient = (): DataCaptureClient => {
  const client = useDataCaptureClientOrNull();
  if (!client) {
    throw new Error('useDataCaptureClient must be used within a DataCaptureClientProvider');
  }
  return client;
};

export type DataCaptureClientProviderProps = React.PropsWithChildren<{
  client: DataCaptureApiClient;
}>;

const DataCaptureClientProvider: FunctionComponent<DataCaptureClientProviderProps> = ({
  children,
  client,
}) => {
  const queryClient = useQueryClient();

  const invalidateRequests = useCallback(
    async (universeId: number): Promise<void> => {
      await queryClient.invalidateQueries({
        queryKey: dataCaptureRequestsQueryKey(universeId),
      });
    },
    [queryClient],
  );

  const listRequests = useCallback(
    async (universeId: number | undefined): Promise<DataCaptureRequestRow[]> => {
      if (!isUniverseId(universeId)) {
        return [];
      }
      const [repository, collectionByKey] = await Promise.all([
        client.getRepository(universeId),
        client.getCollectionStates(universeId),
      ]);
      return parseDataCaptureRepository(repository, collectionByKey);
    },
    [client],
  );

  const startCollection = useCallback(
    async (universeId: number, requestKey: string): Promise<void> => {
      if (!isUniverseId(universeId)) {
        return;
      }
      await client.startCollection(universeId, requestKey);
      await invalidateRequests(universeId);
    },
    [client, invalidateRequests],
  );

  const stopCollection = useCallback(
    async (universeId: number, requestKey: string): Promise<void> => {
      if (!isUniverseId(universeId)) {
        return;
      }
      await client.stopCollection(universeId, requestKey);
      await invalidateRequests(universeId);
    },
    [client, invalidateRequests],
  );

  const queryCaptures = useCallback(
    (universeId: number, request: CaptureQueryRequest): Promise<CaptureObject[]> => {
      if (!isUniverseId(universeId)) {
        return Promise.resolve([]);
      }
      return client.queryCaptures(universeId, request);
    },
    [client],
  );

  const listEngineVersions = useCallback(
    (universeId: number, placeId: number): Promise<string[]> => {
      if (!isUniverseId(universeId) || !isUniverseId(placeId)) {
        return Promise.resolve([]);
      }
      return client.listEngineVersions(universeId, placeId);
    },
    [client],
  );

  const deleteRequest = useCallback(
    async (universeId: number, requestKey: string): Promise<void> => {
      if (!isUniverseId(universeId)) {
        return;
      }
      await client.deleteRequest(universeId, requestKey);
      await invalidateRequests(universeId);
    },
    [client, invalidateRequests],
  );

  const context = useMemo<DataCaptureClient>(
    () => ({
      listRequests,
      startCollection,
      stopCollection,
      deleteRequest,
      queryCaptures,
      listEngineVersions,
    }),
    [
      listRequests,
      startCollection,
      stopCollection,
      deleteRequest,
      queryCaptures,
      listEngineVersions,
    ],
  );

  return (
    <DataCaptureClientContext.Provider value={context}>
      {children}
    </DataCaptureClientContext.Provider>
  );
};

export default DataCaptureClientProvider;
