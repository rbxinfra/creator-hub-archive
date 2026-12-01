import type {
  ConfigRepositoryFull,
  ConfigRepositoryValues,
  ConfigValueFull,
  CreatorConfigsPublicApiPublishDraftRequest as GeneratedPublishDraftRequest,
  CreatorConfigsPublicApiUpdateDraftRequest as GeneratedUpdateDraftRequest,
  DraftHashResponse,
  PublishDraftResponse,
  Repository,
} from '@rbx/client-creator-configs-public-api/v1';
import { CreatorConfigsPublicApiApi } from '@rbx/client-creator-configs-public-api/v1';
import { StatusCodes } from '@rbx/core';
import { createClientConfiguration } from './utils/createClientConfiguration';

const CREATOR_CONFIGS_PUBLIC_API_SERVICE = 'creator-configs-public-api';

const configuration = createClientConfiguration(CREATOR_CONFIGS_PUBLIC_API_SERVICE, 'bedev2');

const creatorConfigsPublicApi = new CreatorConfigsPublicApiApi(configuration);

export type CreatorConfigsPublicApiRepository =
  | 'InExperienceConfig'
  | 'RecommendationServicesConfig'
  | 'DataStoresConfig'
  | 'ExtendedServicesConfig'
  | 'LeaderboardsConfig'
  | 'JourneysConfig'
  // Maps (in the creator-configs-public-api gateway) to the internal
  // RepositoryType.AntiCheatConfiguration / `EnhancedAntiCheat` namespace. Requires the gateway
  // to add this repository to its `Repository` enum + `AllowedRepositories` before it resolves.
  | 'AntiCheatConfig'
  // Creator-authored data capture requests (MicroProfiler / Scene Analysis), in the
  // `TargetedDataCaptures` namespace. Not on the public allowlist: a universe needs a
  // resource-scoped `AllowlistedAccessGrants` entry before calls succeed.
  | 'DataCaptureConfig';
export type CreatorConfigsPublicApiDeploymentStrategy = 'GradualRollout' | 'Immediate';

export type CreatorConfigsPublicApiConfigValueFull = {
  value: unknown;
  description?: string | null;
  lastModifiedTime: string;
  lastAccessedTime: string;
};

export type CreatorConfigsPublicApiConfigRepositoryFull = {
  entries?: Record<string, CreatorConfigsPublicApiConfigValueFull> | null;
  metadata?: { configVersion: number } | null;
};

export type CreatorConfigsPublicApiConfigRepositoryValues = {
  entries?: Record<string, unknown> | null;
  metadata?: { configVersion: number } | null;
};

/** What is staged in a repository's draft. */
export type CreatorConfigsPublicApiDraftSummary = {
  draftHash?: string | null;
  /** Keys with a staged change, including a staged delete. */
  entryKeys: string[];
  hasConditionalRules: boolean;
};

export type CreatorConfigsPublicApiUpdateDraftRequest = {
  draftHash?: string | null;
  entries?: Record<string, unknown> | null;
};

export type CreatorConfigsPublicApiDraftHashResponse = {
  draftHash?: string | null;
};

export type CreatorConfigsPublicApiPublishDraftRequest = {
  draftHash?: string | null;
  message?: string | null;
  deploymentStrategy: CreatorConfigsPublicApiDeploymentStrategy;
};

export type CreatorConfigsPublicApiPublishDraftResponse = {
  configVersion: number;
};

export type CreatorConfigsPublicApiRequestOptions = {
  universeId: string;
  repository: CreatorConfigsPublicApiRepository;
};

export class CreatorConfigsPublicApiHttpError extends Error {
  status: number;

  bodyText: string;

  constructor(args: { status: number; bodyText: string; message?: string }) {
    super(args.message ?? `${CREATOR_CONFIGS_PUBLIC_API_SERVICE} request failed (${args.status})`);
    this.name = 'CreatorConfigsPublicApiHttpError';
    this.status = args.status;
    this.bodyText = args.bodyText;
    // Ensure instanceof works reliably across TS targets.
    Object.setPrototypeOf(this, CreatorConfigsPublicApiHttpError.prototype);
  }
}

const EMPTY_REPOSITORY = {
  entries: null,
  metadata: null,
} satisfies CreatorConfigsPublicApiConfigRepositoryFull;

type ReadableBody = {
  text?: () => Promise<string>;
  clone?: () => ReadableBody;
};

type HttpErrorResponse = ReadableBody & {
  status: number;
};

function isHttpErrorResponse(value: unknown): value is HttpErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number'
  );
}

function getHttpErrorResponse(error: unknown): HttpErrorResponse | null {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return null;
  }
  return isHttpErrorResponse(error.response) ? error.response : null;
}

async function readErrorBody(response: ReadableBody): Promise<string> {
  try {
    const source = typeof response.clone === 'function' ? response.clone() : response;
    if (typeof source.text !== 'function') {
      return '';
    }
    return await source.text();
  } catch {
    return '';
  }
}

async function rethrowAsHttpError(error: unknown): Promise<never> {
  const response = getHttpErrorResponse(error);
  if (!response) {
    throw error;
  }
  const bodyText = await readErrorBody(response);
  throw new CreatorConfigsPublicApiHttpError({
    status: response.status,
    bodyText,
    message: `${CREATOR_CONFIGS_PUBLIC_API_SERVICE} request failed (${response.status}): ${bodyText}`,
  });
}

function toTimestamp(value: Date | undefined): string {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    return '';
  }
  return value.toISOString();
}

function mapMetadata(
  metadata: { configVersion?: number } | null | undefined,
): { configVersion: number } | null | undefined {
  if (metadata == null) {
    return metadata;
  }
  return { configVersion: metadata.configVersion ?? 0 };
}

function mapConfigValueFull(entry: ConfigValueFull): CreatorConfigsPublicApiConfigValueFull {
  return {
    value: entry.value,
    description: entry.description,
    lastModifiedTime: toTimestamp(entry.lastModifiedTime),
    lastAccessedTime: toTimestamp(entry.lastAccessedTime),
  };
}

function mapRepositoryFull(
  repository: ConfigRepositoryFull,
): CreatorConfigsPublicApiConfigRepositoryFull {
  if (repository.entries == null) {
    return {
      entries: repository.entries,
      metadata: mapMetadata(repository.metadata),
    };
  }

  const entries: Record<string, CreatorConfigsPublicApiConfigValueFull> = {};
  for (const [key, entry] of Object.entries(repository.entries)) {
    entries[key] = mapConfigValueFull(entry);
  }
  return {
    entries,
    metadata: mapMetadata(repository.metadata),
  };
}

function mapRepositoryValues(
  repository: ConfigRepositoryValues,
): CreatorConfigsPublicApiConfigRepositoryValues {
  return {
    entries: repository.entries,
    metadata: mapMetadata(repository.metadata),
  };
}

function mapDraftHash(response: DraftHashResponse): CreatorConfigsPublicApiDraftHashResponse {
  return { draftHash: response.draftHash };
}

function mapPublishResponse(
  response: PublishDraftResponse,
): CreatorConfigsPublicApiPublishDraftResponse {
  return { configVersion: response.configVersion ?? 0 };
}

function toRepository(repository: CreatorConfigsPublicApiRepository): Repository {
  return repository;
}

function toUpdateDraftRequest(
  body: CreatorConfigsPublicApiUpdateDraftRequest,
): GeneratedUpdateDraftRequest {
  return {
    draftHash: body.draftHash,
    entries: body.entries,
  };
}

function toPublishDraftRequest(
  body: CreatorConfigsPublicApiPublishDraftRequest,
): GeneratedPublishDraftRequest {
  return {
    draftHash: body.draftHash,
    message: body.message,
    deploymentStrategy: body.deploymentStrategy,
  };
}

export async function getConfigRepositoryFull({
  universeId,
  repository,
}: CreatorConfigsPublicApiRequestOptions): Promise<CreatorConfigsPublicApiConfigRepositoryFull> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiGetConfigRepositoryFull({
      universeId,
      repository: toRepository(repository),
    });
    return mapRepositoryFull(response);
  } catch (error: unknown) {
    // A 404 means this universe has not created any configs yet.
    if (getHttpErrorResponse(error)?.status === StatusCodes.NOT_FOUND) {
      return EMPTY_REPOSITORY;
    }
    return rethrowAsHttpError(error);
  }
}

export async function getConfigRepositoryValues({
  universeId,
  repository,
}: CreatorConfigsPublicApiRequestOptions): Promise<CreatorConfigsPublicApiConfigRepositoryValues> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiGetConfigRepositoryValues(
      {
        universeId,
        repository: toRepository(repository),
      },
    );
    return mapRepositoryValues(response);
  } catch (error: unknown) {
    // A 404 means this universe has not created any configs yet.
    if (getHttpErrorResponse(error)?.status === StatusCodes.NOT_FOUND) {
      return EMPTY_REPOSITORY;
    }
    return rethrowAsHttpError(error);
  }
}

/** Reads what is staged in the draft. Returns `null` when the repository has no draft. */
export async function getConfigRepositoryDraft({
  universeId,
  repository,
}: CreatorConfigsPublicApiRequestOptions): Promise<CreatorConfigsPublicApiDraftSummary | null> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiGetConfigRepositoryDraft({
      universeId,
      repository: toRepository(repository),
    });
    const rules = response.conditionalRules;
    return {
      draftHash: response.draftHash,
      entryKeys: Object.keys(response.entries ?? {}),
      hasConditionalRules:
        Object.keys(rules?.rules ?? {}).length > 0 || (rules?.rulesOrder ?? []).length > 0,
    };
  } catch (error: unknown) {
    // A 404 means nothing is staged.
    if (getHttpErrorResponse(error)?.status === StatusCodes.NOT_FOUND) {
      return null;
    }
    return rethrowAsHttpError(error);
  }
}

/** Throws away the draft. With a `draftHash`, it fails if the draft has changed since. */
export async function discardDraft(
  { universeId, repository }: CreatorConfigsPublicApiRequestOptions,
  draftHash?: string | null,
): Promise<void> {
  try {
    await creatorConfigsPublicApi.creatorConfigsPublicApiDeleteDraft({
      universeId,
      repository: toRepository(repository),
      creatorConfigsPublicApiDeleteDraftRequest: { draftHash },
    });
  } catch (error: unknown) {
    return rethrowAsHttpError(error);
  }
}

export async function updateDraft(
  { universeId, repository }: CreatorConfigsPublicApiRequestOptions,
  body: CreatorConfigsPublicApiUpdateDraftRequest,
): Promise<CreatorConfigsPublicApiDraftHashResponse> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiUpdateDraft({
      universeId,
      repository: toRepository(repository),
      creatorConfigsPublicApiUpdateDraftRequest: toUpdateDraftRequest(body),
    });
    return mapDraftHash(response);
  } catch (error: unknown) {
    return rethrowAsHttpError(error);
  }
}

export async function overwriteDraft(
  { universeId, repository }: CreatorConfigsPublicApiRequestOptions,
  body: CreatorConfigsPublicApiUpdateDraftRequest,
): Promise<CreatorConfigsPublicApiDraftHashResponse> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiOverwriteDraft({
      universeId,
      repository: toRepository(repository),
      creatorConfigsPublicApiUpdateDraftRequest: toUpdateDraftRequest(body),
    });
    return mapDraftHash(response);
  } catch (error: unknown) {
    return rethrowAsHttpError(error);
  }
}

export async function publishDraft(
  { universeId, repository }: CreatorConfigsPublicApiRequestOptions,
  body: CreatorConfigsPublicApiPublishDraftRequest,
): Promise<CreatorConfigsPublicApiPublishDraftResponse> {
  try {
    const response = await creatorConfigsPublicApi.creatorConfigsPublicApiPublishDraft({
      universeId,
      repository: toRepository(repository),
      creatorConfigsPublicApiPublishDraftRequest: toPublishDraftRequest(body),
    });
    return mapPublishResponse(response);
  } catch (error: unknown) {
    return rethrowAsHttpError(error);
  }
}

export const BOOSTED_CORES_KEY = 'BoostedCoresEnabledPlaceIds';

const EXTENDED_SERVICES_REPOSITORY: CreatorConfigsPublicApiRepository = 'ExtendedServicesConfig';

const DEFAULT_BOOSTED_CORES_PUBLISH_MESSAGE = 'Updated boosted cores place ids through creator-hub';

export async function publishExtendedServicesCoresPlaceIds(
  universeId: string,
  placeIds: number[],
  message = DEFAULT_BOOSTED_CORES_PUBLISH_MESSAGE,
): Promise<CreatorConfigsPublicApiPublishDraftResponse> {
  const opts: CreatorConfigsPublicApiRequestOptions = {
    universeId,
    repository: EXTENDED_SERVICES_REPOSITORY,
  };
  const { draftHash } = await updateDraft(opts, {
    entries: { [BOOSTED_CORES_KEY]: placeIds },
  });
  if (!draftHash) {
    throw new Error('Missing draftHash');
  }
  return publishDraft(opts, {
    draftHash,
    message,
    deploymentStrategy: 'Immediate',
  });
}

export async function getExtendedServicesCoresPlaceIds(universeId: string): Promise<number[]> {
  const repo = await getConfigRepositoryValues({
    universeId,
    repository: EXTENDED_SERVICES_REPOSITORY,
  });
  const raw = repo.entries?.[BOOSTED_CORES_KEY];
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  );
}
