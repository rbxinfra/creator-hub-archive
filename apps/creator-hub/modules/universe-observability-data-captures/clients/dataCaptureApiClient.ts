import type { CreatorConfigsPublicApiConfigRepositoryFull } from '@modules/clients/creatorConfigsPublicApi';
import { serverManagementApi } from '@modules/server-management/clients/serverManagementApi';
import {
  mockDataCaptureCollectionByKey,
  mockDataCaptureRepository,
} from '../fixtures/mockDataCaptureRepository';
import { mockDataCaptures } from '../fixtures/mockDataCaptures';
import type { CaptureObject, CaptureQueryRequest } from '../types/dataCapture';
import type { DataCaptureCollectionState } from '../types/dataCaptureRequest';
import { filterCaptures } from '../utils/filterCaptures';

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
  queryCaptures: (universeId: number, request: CaptureQueryRequest) => Promise<CaptureObject[]>;
  /**
   * Engine versions the universe's servers have run, from the server list's filter options.
   * The endpoint is per place, so callers pass the root place to cover the universe.
   */
  listEngineVersions: (universeId: number, placeId: number) => Promise<string[]>;
};

const unimplemented = async (): Promise<void> => {};

const listEngineVersionsForPlace = async (
  universeId: number,
  placeId: number,
): Promise<string[]> => {
  const response = await serverManagementApi.gameServersGetFilterOptions({ universeId, placeId });
  return (response.filters?.engineVersion?.values ?? []).map(String);
};

export const createDataCaptureApiClient = (
  overrides: Partial<DataCaptureApiClient> = {},
): DataCaptureApiClient => ({
  getRepository: async () => mockDataCaptureRepository,
  getCollectionStates: async () => mockDataCaptureCollectionByKey,
  startCollection: unimplemented,
  stopCollection: unimplemented,
  deleteRequest: unimplemented,
  queryCaptures: async (universeId, request) =>
    filterCaptures(
      mockDataCaptures.map((capture) => ({ ...capture, resourceId: String(universeId) })),
      request,
    ),
  listEngineVersions: listEngineVersionsForPlace,
  ...overrides,
});

/** Fixture client used until the public API repository and collection APIs exist. */
export const dataCaptureFixtureApiClient = createDataCaptureApiClient();
