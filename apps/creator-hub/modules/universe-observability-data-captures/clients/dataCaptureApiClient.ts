import {
  discardDraft,
  getConfigRepositoryDraft,
  getConfigRepositoryFull,
  getConfigRepositoryValues,
  publishDraft,
  updateDraft,
  type CreatorConfigsPublicApiConfigRepositoryFull,
  type CreatorConfigsPublicApiConfigRepositoryValues,
  type CreatorConfigsPublicApiDraftHashResponse,
  type CreatorConfigsPublicApiDraftSummary,
  type CreatorConfigsPublicApiPublishDraftResponse,
  type CreatorConfigsPublicApiUpdateDraftRequest,
} from '@modules/clients/creatorConfigsPublicApi';
import { serverManagementApi } from '@modules/server-management/clients/serverManagementApi';
import {
  mockDataCaptureCollectionByKey,
  mockDataCaptureRepository,
} from '../fixtures/mockDataCaptureRepository';
import { mockDataCaptures } from '../fixtures/mockDataCaptures';
import {
  CaptureResourceType,
  type CaptureFileVariant,
  type CaptureObject,
  type CaptureQueryRequest,
} from '../types/dataCapture';
import type { DataCaptureCollectionState } from '../types/dataCaptureRequest';
import { fromApiCaptureObjects, toApiCaptureQueryRequest } from '../utils/captureApiMapping';
import { filterCaptures } from '../utils/filterCaptures';
import { dataCaptureRepositoryOptions } from './dataCaptureDraftRules';
import { dataCaptureDownloadApi, dataCaptureQueryApi } from './dataCaptureManagementApi';

/**
 * Network boundary for data captures. Each method is one call, with no retry or branching: how
 * the calls combine into a save or delete, and which of them retry, is up to
 * `DataCaptureClientProvider`.
 *
 * Requests are config entries in the `DataCaptureConfig` repository of creator-configs-public-api.
 * Collection progress is a separate API, so it has its own method. Start and stop are the row
 * actions.
 */
export type DataCaptureApiClient = {
  getRepository: (universeId: number) => Promise<CreatorConfigsPublicApiConfigRepositoryFull>;
  /** The shared draft, or `null` when nothing is staged. */
  getDraft: (universeId: number) => Promise<CreatorConfigsPublicApiDraftSummary | null>;
  /** Merges entries into the draft. With a `draftHash`, fails if the draft has changed since. */
  updateDraft: (
    universeId: number,
    body: CreatorConfigsPublicApiUpdateDraftRequest,
  ) => Promise<CreatorConfigsPublicApiDraftHashResponse>;
  /**
   * The published values without metadata. A key-existence check reads this, not the full config:
   * the full read looks up metadata for every key in one call, which the config service refuses
   * past 500 keys.
   */
  getPublishedValues: (
    universeId: number,
  ) => Promise<CreatorConfigsPublicApiConfigRepositoryValues>;
  /** Deploys the draft immediately. Fails if the draft no longer has this hash. */
  publishDraft: (
    universeId: number,
    draftHash: string,
  ) => Promise<CreatorConfigsPublicApiPublishDraftResponse>;
  /**
   * Throws away the draft. With a `draftHash`, it fails if the draft has changed since. Without
   * one, it deletes whatever draft exists. A missing draft is a 404.
   */
  discardDraft: (universeId: number, draftHash?: string | null) => Promise<void>;
  getCollectionStates: (
    universeId: number,
  ) => Promise<Readonly<Record<string, DataCaptureCollectionState>>>;
  startCollection: (universeId: number, requestKey: string) => Promise<void>;
  stopCollection: (universeId: number, requestKey: string) => Promise<void>;
  /**
   * Newest first. The API returns at most 500 captures and does not page. A capture without the
   * session id (client) or job id (server) the page opens it by is left out.
   */
  queryCaptures: (
    universeId: number,
    request: CaptureQueryRequest,
    signal?: AbortSignal,
  ) => Promise<CaptureObject[]>;
  /** One file of a capture, as the API stores it. */
  downloadCapture: (
    universeId: number,
    captureId: string,
    fileVariant: CaptureFileVariant,
  ) => Promise<Blob>;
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

const FIXTURE_DRAFT_HASH = 'fixture-draft';

/**
 * Builds a client from fixtures. Pass overrides for the methods a caller needs to control.
 * Tests use this. The page uses {@link dataCaptureApiClient}, which swaps in the real calls.
 */
export const createDataCaptureApiClient = (
  overrides: Partial<DataCaptureApiClient> = {},
): DataCaptureApiClient => ({
  getRepository: async () => mockDataCaptureRepository,
  getDraft: async () => ({
    draftHash: FIXTURE_DRAFT_HASH,
    entryKeys: [],
    hasConditionalRules: false,
  }),
  updateDraft: async () => ({ draftHash: FIXTURE_DRAFT_HASH }),
  getPublishedValues: async () => ({ entries: null, metadata: null }),
  publishDraft: async () => ({ configVersion: 1 }),
  discardDraft: unimplemented,
  getCollectionStates: async () => mockDataCaptureCollectionByKey,
  startCollection: unimplemented,
  stopCollection: unimplemented,
  queryCaptures: async (universeId, request) =>
    filterCaptures(
      mockDataCaptures.map((capture) => ({ ...capture, resourceId: String(universeId) })),
      request,
    ),
  downloadCapture: async (universeId, captureId, fileVariant) =>
    new Blob([JSON.stringify({ universeId, captureId, fileVariant })], {
      type: 'application/json',
    }),
  listEngineVersions: listEngineVersionsForPlace,
  ...overrides,
});

/** Fixture client for tests and stories. It never calls the config API. */
export const dataCaptureFixtureApiClient = createDataCaptureApiClient();

/**
 * The client the pages use. Requests read and write through creator-configs-public-api, so a
 * universe needs a `DataCaptureConfig` access grant there or the calls fail. Captures read and
 * download through the analytics-data-capture management API, which needs edit permission on the
 * universe. Collection state stays empty (every request reads as requested) until the management
 * API's control endpoints exist (DSA-6550), and start and stop do nothing.
 */
export const dataCaptureApiClient = createDataCaptureApiClient({
  getRepository: (universeId) => getConfigRepositoryFull(dataCaptureRepositoryOptions(universeId)),
  getDraft: (universeId) => getConfigRepositoryDraft(dataCaptureRepositoryOptions(universeId)),
  updateDraft: (universeId, body) => updateDraft(dataCaptureRepositoryOptions(universeId), body),
  getPublishedValues: (universeId) =>
    getConfigRepositoryValues(dataCaptureRepositoryOptions(universeId)),
  publishDraft: (universeId, draftHash) =>
    publishDraft(dataCaptureRepositoryOptions(universeId), {
      draftHash,
      deploymentStrategy: 'Immediate',
    }),
  discardDraft: (universeId, draftHash) =>
    discardDraft(dataCaptureRepositoryOptions(universeId), draftHash),
  getCollectionStates: async () => ({}),
  queryCaptures: async (universeId, request, signal) => {
    const response = await dataCaptureQueryApi.captureQueryCaptures(
      {
        resourceType: CaptureResourceType.Universe,
        resourceId: String(universeId),
        captureQueryRequest: toApiCaptureQueryRequest(request),
      },
      { signal },
    );
    return fromApiCaptureObjects(response.captures);
  },
  downloadCapture: (universeId, captureId, fileVariant) =>
    dataCaptureDownloadApi.captureDownloadDownloadCapture({
      resourceType: CaptureResourceType.Universe,
      resourceId: String(universeId),
      captureId,
      fileVariant,
    }),
});
