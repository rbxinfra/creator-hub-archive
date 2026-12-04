import assetdeliveryClient from '@modules/clients/assetdelivery';
import assetsUploadApiClient, { AssetType, FieldMask } from '@modules/clients/assetsupload';
import developClient from '@modules/clients/develop';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import {
  ComputeFunctionAssetType,
  ComputeFunctionListLimit,
} from '../constants/computeFunctionConstants';
import type {
  ComputeFunctionBundle,
  ComputeFunctionCreator,
  ComputeFunctionListItem,
  ComputeFunctionSummary,
} from '../types/ComputeFunction';
import {
  buildComputeFunctionBundle,
  ComputeFunctionBundleError,
  parseComputeFunctionBundle,
} from '../utils/computeFunctionBundle';

const BundleContentType = 'application/zip';
const BundleFileName = 'bundle.zip';

/**
 * The upload was accepted but polling never saw it finish, so it may still finish.
 * Callers shouldn't treat it as a failure: retrying a create would make a second asset.
 */
export class ComputeFunctionUploadPendingError extends Error {
  constructor() {
    super('Compute function upload is still processing');
    this.name = 'ComputeFunctionUploadPendingError';
  }
}

// Same cadence as pollForCompletedOperation in @modules/clients/assetsUploadPolling.
const UploadPollIntervalMs = 1000;
const UploadPollMaxAttempts = 25;

const waitForPollInterval = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, UploadPollIntervalMs);
  });

/**
 * Polls the upload operation until it finishes. Unlike pollForCompletedOperation, a failed
 * status check isn't treated as a failed upload: the upload was already accepted, so we keep
 * polling and report it as still processing if we never see a result.
 */
const waitForUpload = async (operationId: string, attempt = 0): Promise<number | null> => {
  const operation = await assetsUploadApiClient
    .getOperationStatus(operationId)
    .catch(() => undefined);
  if (operation?.done === true) {
    if (operation.error != null) {
      throw new Error(operation.error.message ?? 'Asset upload failed');
    }
    return operation.response?.assetId ?? null;
  }
  if (attempt + 1 >= UploadPollMaxAttempts) {
    throw new ComputeFunctionUploadPendingError();
  }
  await waitForPollInterval();
  return waitForUpload(operationId, attempt + 1);
};

const toBundleFile = (bundle: ComputeFunctionBundle) =>
  // slice() narrows the buffer type to ArrayBuffer, which BlobPart requires.
  new File([buildComputeFunctionBundle(bundle).slice()], BundleFileName, {
    type: BundleContentType,
  });

/**
 * Lists the ComputeFunction assets owned by the creator (the group, or the signed-in user).
 * Creators are capped well below one page, so we only read the first page.
 */
const listComputeFunctionAssetIds = async (groupId?: number): Promise<number[]> => {
  const { data } = await itemconfigurationClient.getCreations(
    ComputeFunctionAssetType,
    false,
    groupId,
    ComputeFunctionListLimit,
  );
  return (data ?? []).flatMap(({ assetId }) => (assetId == null ? [] : [assetId]));
};

const getComputeFunctionSummaries = async (
  assetIds: number[],
): Promise<ComputeFunctionSummary[]> => {
  const { data } = await developClient.getAssetDetails(assetIds);
  return (data ?? []).flatMap(({ id, name, updated }) =>
    id == null ? [] : [{ assetId: id, name: name ?? String(id), updated }],
  );
};

/**
 * Resolves CDN download locations for the assets in one batch. Missing locations are omitted.
 * Asks for each asset's known version: right after an upload, assetdelivery's "latest" can
 * still be the previous version.
 */
const getBundleLocations = async (
  assetIds: number[],
  versions: Map<number, number | undefined>,
): Promise<Map<number, string>> => {
  const items = await assetdeliveryClient.getAssets(
    assetIds.map((assetId) => ({
      assetId,
      requestId: String(assetId),
      version: versions.get(assetId),
    })),
  );
  const locations = new Map<number, string>();
  items.forEach(({ requestId, location }) => {
    if (requestId && location) {
      locations.set(Number(requestId), location);
    }
  });
  return locations;
};

/** Latest version number, or undefined if it can't be read; the version is shown but not required. */
const getLatestVersion = async (assetId: number): Promise<number | undefined> => {
  try {
    const { revisionId } = await assetsUploadApiClient.getAsset(assetId, [FieldMask.REVISION_ID]);
    const version = Number(revisionId);
    return Number.isInteger(version) && version > 0 ? version : undefined;
  } catch {
    return undefined;
  }
};

const getLatestVersions = async (assetIds: number[]): Promise<Map<number, number | undefined>> =>
  new Map(
    await Promise.all(
      assetIds.map(async (assetId) => [assetId, await getLatestVersion(assetId)] as const),
    ),
  );

const downloadBundle = async (location: string): Promise<ComputeFunctionBundle> => {
  const response = await fetch(location);
  if (!response.ok) {
    throw new Error(`Failed to download compute function bundle: ${response.status}`);
  }
  return parseComputeFunctionBundle(new Uint8Array(await response.arrayBuffer()));
};

/**
 * There is no universe-scoped listing API yet, so we fetch all of the creator's
 * ComputeFunction assets, look up each one's latest version, download every bundle, and keep those whose `config.json`
 * targets this universe. Invalid bundles are skipped; a failed download fails the whole list.
 *
 * Only acceptable at beta scale (a handful of functions per creator): every load downloads
 * all of the viewing user's functions, and collaborators see only their own.
 *
 * TODO: Replace the `config.json` filter with a by-universe listing (CreatorType.Experience
 * or a creator-compute binding-record endpoint) once available.
 */
export const listUniverseComputeFunctions = async (
  universeId: number,
  groupId?: number,
): Promise<ComputeFunctionListItem[]> => {
  const assetIds = await listComputeFunctionAssetIds(groupId);
  if (assetIds.length === 0) {
    return [];
  }
  const [summaries, versions] = await Promise.all([
    getComputeFunctionSummaries(assetIds),
    getLatestVersions(assetIds),
  ]);
  const locations = await getBundleLocations(assetIds, versions);
  if (locations.size === 0) {
    throw new Error('No download locations returned for compute function bundles');
  }
  const downloadable = summaries.flatMap((summary) => {
    const location = locations.get(summary.assetId);
    return location ? [{ summary, location }] : [];
  });
  const results = await Promise.allSettled(
    downloadable.map(async ({ summary, location }) => ({
      ...summary,
      bundle: await downloadBundle(location),
    })),
  );
  // Bundles that aren't valid compute functions are skipped. Any failed download fails the
  // list instead: it could be one of this universe's functions, so showing the rest would hide
  // it and let Create reuse its name.
  const downloadFailure = results.find(
    (result) =>
      result.status === 'rejected' && !(result.reason instanceof ComputeFunctionBundleError),
  );
  if (downloadFailure?.status === 'rejected') {
    throw new Error('Failed to download a compute function bundle', {
      cause: downloadFailure.reason,
    });
  }
  return results.flatMap((result) =>
    result.status === 'fulfilled' && result.value.bundle.config.universeId === universeId
      ? [{ ...result.value, version: versions.get(result.value.assetId) }]
      : [],
  );
};

/**
 * Name and latest version of one compute function, for pages that don't need its bundle.
 * Undefined if the asset can't be found.
 */
export const getComputeFunctionDetails = async (
  assetId: number,
): Promise<{ name: string; version?: number } | undefined> => {
  const [summaries, version] = await Promise.all([
    getComputeFunctionSummaries([assetId]),
    getLatestVersion(assetId),
  ]);
  const summary = summaries.find((item) => item.assetId === assetId);
  return summary ? { name: summary.name, version } : undefined;
};

export const createComputeFunction = async ({
  name,
  creator,
  bundle,
}: {
  name: string;
  creator: ComputeFunctionCreator;
  bundle: ComputeFunctionBundle;
}): Promise<number> => {
  const operationId = await assetsUploadApiClient.createAssetAndGetOperationId(
    {
      assetType: AssetType.ComputeFunction,
      displayName: name,
      description: '',
      creationContext: { creator },
    },
    toBundleFile(bundle),
  );
  const assetId = await waitForUpload(operationId);
  if (assetId == null) {
    throw new Error('Compute function creation did not return an asset id');
  }
  return assetId;
};

/** Uploads a new version of the bundle and returns its version number, if it can be read. */
export const updateComputeFunction = async ({
  assetId,
  bundle,
}: {
  assetId: number;
  bundle: ComputeFunctionBundle;
}): Promise<number | undefined> => {
  const operationId = await assetsUploadApiClient.updateAssetAndGetOperationId(
    assetId,
    [],
    { assetId },
    toBundleFile(bundle),
  );
  await waitForUpload(operationId);
  return getLatestVersion(assetId);
};
