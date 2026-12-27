import React, { type FunctionComponent, useCallback, useContext, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CreatorConfigsPublicApiHttpError,
  type CreatorConfigsPublicApiConfigRepositoryValues,
} from '@modules/clients/creatorConfigsPublicApi';
import type { DataCaptureApiClient } from '../clients/dataCaptureApiClient';
import type { CaptureFileVariant, CaptureObject, CaptureQueryRequest } from '../types/dataCapture';
import type { DataCaptureConfig } from '../types/dataCaptureConfig';
import type { DataCaptureRequestRow, SaveDataCaptureRequest } from '../types/dataCaptureRequest';
import { parseDataCaptureRepository } from '../utils/parseDataCaptureRepository';
import { isEmptyDraftError } from '../utils/parseDataCaptureSaveError';

export const DATA_CAPTURE_REQUESTS_QUERY_KEY = ['data-capture-requests'] as const;
export const DATA_CAPTURES_QUERY_KEY = ['data-captures'] as const;

export const dataCaptureRequestsQueryKey = (universeId: number) =>
  [...DATA_CAPTURE_REQUESTS_QUERY_KEY, universeId] as const;

export const dataCapturesQueryKey = <TQuery,>(universeId: number, query: TQuery) =>
  [...DATA_CAPTURES_QUERY_KEY, universeId, query] as const;

export const DATA_CAPTURE_ENGINE_VERSIONS_QUERY_KEY = ['data-capture-engine-versions'] as const;

export const dataCaptureEngineVersionsQueryKey = (universeId: number, placeId: number) =>
  [...DATA_CAPTURE_ENGINE_VERSIONS_QUERY_KEY, universeId, placeId] as const;

export const dataCapturePublishedValuesQueryKey = (universeId: number) =>
  ['data-capture-published-values', universeId] as const;

const NOT_FOUND = 404;

/** Attempts after the first one, for a step that is safe to repeat. */
const DISCARD_STEP_RETRIES = 3;

const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 8_000;

/**
 * Retry settings for a data capture write. Held on an object so a test can replace the wait
 * without waiting out the backoff.
 *
 * A network failure or a 5xx might clear on its own, so those are repeated. A 4xx is not: it
 * means the request itself was refused.
 */
export const dataCaptureStepRetry = {
  isTransient: (error: unknown): boolean =>
    !(error instanceof CreatorConfigsPublicApiHttpError) || error.status >= 500,
  retry:
    (maxRetries: number) =>
    (failureCount: number, error: unknown): boolean =>
      failureCount < maxRetries && dataCaptureStepRetry.isTransient(error),
  /** Exponential backoff: 0.5 s, 1 s, 2 s, up to 8 s. */
  delay: (attemptIndex: number): number =>
    Math.min(BASE_RETRY_DELAY_MS * 2 ** attemptIndex, MAX_RETRY_DELAY_MS),
};

const isUniverseId = (universeId: number | undefined): universeId is number =>
  universeId != null && Number.isFinite(universeId) && universeId > 0;

export type DataCaptureClient = {
  listRequests: (universeId: number | undefined) => Promise<DataCaptureRequestRow[]>;
  /** Published entry values, used to tell whether a key already exists. */
  getPublishedValues: (
    universeId: number,
  ) => Promise<CreatorConfigsPublicApiConfigRepositoryValues>;
  /** Discards any draft, writes one entry, then publishes it immediately. */
  saveRequest: (universeId: number, request: SaveDataCaptureRequest) => Promise<void>;
  /** Removes one request: a `null` draft entry, then an immediate publish. */
  deleteRequest: (universeId: number, requestKey: string) => Promise<void>;
  startCollection: (universeId: number, requestKey: string) => Promise<void>;
  stopCollection: (universeId: number, requestKey: string) => Promise<void>;
  queryCaptures: (
    universeId: number,
    request: CaptureQueryRequest,
    signal?: AbortSignal,
  ) => Promise<CaptureObject[]>;
  downloadCapture: (
    universeId: number,
    captureId: string,
    fileVariant: CaptureFileVariant,
  ) => Promise<Blob>;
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

type PublishVariables = {
  universeId: number;
  draftHash: string;
};

type StageEntryVariables = {
  universeId: number;
  key: string;
  /** `null` stages a delete. */
  value: DataCaptureConfig | null;
};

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

  // The steps of a save or delete. Each has its own retry, and only a step that is safe to repeat
  // retries, and then only on a network error or a 5xx:
  // - Discarding retries. A draft left behind would be published with the next change, so it is
  //   removed first. A 404 means there was nothing to remove.
  // - Staging and publishing are not repeated. A lost response can mean the call landed, and a
  //   second publish of a draft that already went out finds no draft.

  const getPublishedValues = useCallback(
    (universeId: number) => client.getPublishedValues(universeId),
    [client],
  );

  const { mutateAsync: stageEntry } = useMutation({
    mutationFn: ({ universeId, key, value }: StageEntryVariables) =>
      client.updateDraft(universeId, { entries: { [key]: value } }),
    retry: false,
  });

  const { mutateAsync: publish } = useMutation({
    mutationFn: ({ universeId, draftHash }: PublishVariables) =>
      client.publishDraft(universeId, draftHash),
    retry: false,
  });

  // A draft that is already gone is what was asked for, so a 404 ends the step.
  const { mutateAsync: discard } = useMutation({
    mutationFn: async (universeId: number): Promise<void> => {
      try {
        await client.discardDraft(universeId);
      } catch (error: unknown) {
        if (error instanceof CreatorConfigsPublicApiHttpError && error.status === NOT_FOUND) {
          return;
        }
        throw error;
      }
    },
    retry: dataCaptureStepRetry.retry(DISCARD_STEP_RETRIES),
    retryDelay: dataCaptureStepRetry.delay,
  });

  /**
   * Replaces the shared draft with one entry and publishes it. A `null` value deletes the entry.
   *
   * Any draft is discarded first, including one left by an earlier failed publish, so the publish
   * deploys only this entry. An update with no hash creates the draft when none exists.
   */
  const publishEntry = useCallback(
    async (universeId: number, key: string, value: DataCaptureConfig | null): Promise<void> => {
      await discard(universeId);
      const stagedResult = await stageEntry({ universeId, key, value });
      if (!stagedResult.draftHash) {
        throw new Error('Missing draftHash');
      }
      try {
        await publish({ universeId, draftHash: stagedResult.draftHash });
      } catch (error: unknown) {
        // The entry already has this value, for example an edit with no changes or a delete of a
        // key that is gone. The server rejects that publish, but the result is what was asked for.
        if (isEmptyDraftError(error)) {
          return;
        }
        throw error;
      }
    },
    [discard, publish, stageEntry],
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

  const saveRequest = useCallback(
    async (universeId: number, { key, config }: SaveDataCaptureRequest): Promise<void> => {
      if (!isUniverseId(universeId)) {
        return;
      }
      await publishEntry(universeId, key, config);
      await invalidateRequests(universeId);
    },
    [invalidateRequests, publishEntry],
  );

  const deleteRequest = useCallback(
    async (universeId: number, requestKey: string): Promise<void> => {
      if (!isUniverseId(universeId)) {
        return;
      }
      await publishEntry(universeId, requestKey, null);
      await invalidateRequests(universeId);
    },
    [invalidateRequests, publishEntry],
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
    (
      universeId: number,
      request: CaptureQueryRequest,
      signal?: AbortSignal,
    ): Promise<CaptureObject[]> => {
      if (!isUniverseId(universeId)) {
        return Promise.resolve([]);
      }
      return client.queryCaptures(universeId, request, signal);
    },
    [client],
  );

  const downloadCapture = useCallback(
    (universeId: number, captureId: string, fileVariant: CaptureFileVariant): Promise<Blob> => {
      if (!isUniverseId(universeId)) {
        return Promise.reject(new Error('A universe is required to download a capture'));
      }
      return client.downloadCapture(universeId, captureId, fileVariant);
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

  const context = useMemo<DataCaptureClient>(
    () => ({
      getPublishedValues,
      listRequests,
      saveRequest,
      deleteRequest,
      startCollection,
      stopCollection,
      queryCaptures,
      downloadCapture,
      listEngineVersions,
    }),
    [
      getPublishedValues,
      listRequests,
      saveRequest,
      deleteRequest,
      startCollection,
      stopCollection,
      queryCaptures,
      downloadCapture,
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
