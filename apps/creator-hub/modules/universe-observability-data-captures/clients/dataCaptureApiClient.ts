import type { CreatorConfigsPublicApiConfigRepositoryFull } from '@modules/clients/creatorConfigsPublicApi';
import {
  mockDataCaptureCollectionByKey,
  mockDataCaptureRepository,
} from '../fixtures/mockDataCaptureRepository';
import type { DataCaptureCollectionState } from '../types/dataCaptureRequest';

/**
 * Network boundary for data captures.
 *
 * `getRepository` stands in for `getConfigRepositoryFull` until the public API
 * exposes the data-capture repository. Collection progress is a separate API,
 * so it has its own method. Start, stop, and delete are the row actions.
 */
export type DataCaptureApiClient = {
  getRepository: (universeId: number) => Promise<CreatorConfigsPublicApiConfigRepositoryFull>;
  getCollectionStates: (
    universeId: number,
  ) => Promise<Readonly<Record<string, DataCaptureCollectionState>>>;
  startCollection: (universeId: number, requestKey: string) => Promise<void>;
  stopCollection: (universeId: number, requestKey: string) => Promise<void>;
  deleteRequest: (universeId: number, requestKey: string) => Promise<void>;
};

const unimplemented = async (): Promise<void> => {};

export const createDataCaptureApiClient = (
  overrides: Partial<DataCaptureApiClient> = {},
): DataCaptureApiClient => ({
  getRepository: async () => mockDataCaptureRepository,
  getCollectionStates: async () => mockDataCaptureCollectionByKey,
  startCollection: unimplemented,
  stopCollection: unimplemented,
  deleteRequest: unimplemented,
  ...overrides,
});

/** Fixture client used until the public API repository and collection APIs exist. */
export const dataCaptureFixtureApiClient = createDataCaptureApiClient();
