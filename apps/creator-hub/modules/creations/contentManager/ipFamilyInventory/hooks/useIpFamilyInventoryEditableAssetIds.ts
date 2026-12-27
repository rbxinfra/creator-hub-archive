import { skipToken, useQuery } from '@tanstack/react-query';
import {
  ApiPermissionStatus,
  AssetConsumerAction,
  SubjectType,
} from '@rbx/client-asset-permissions-api/v1';
import assetPermissionsApiClient from '@modules/clients/assetPermissions';
import { LIST_IP_FAMILY_INVENTORY_EDITABLE_ASSET_IDS } from '../queryKeys';

// Pages can hold up to 500 items, so checks are split to keep each batch request small.
const EDIT_PERMISSION_BATCH_SIZE = 100;

type UseIpFamilyInventoryEditableAssetIdsParams = {
  assetIds: readonly number[];
  userId: number | undefined;
};

const getEditableAssetIds = async (
  assetIds: readonly number[],
  userId: number,
  previousEditableAssetIds: ReadonlySet<number> | undefined,
): Promise<Set<number>> => {
  const chunks = chunkAssetIds(assetIds);
  const results = await Promise.allSettled(
    chunks.map((chunk) => getEditableAssetIdsInChunk(chunk, userId)),
  );
  throwIfAllChunksRejected(results);
  return new Set(
    chunks.flatMap((chunk, index) =>
      getChunkEditableAssetIds(chunk, results[index], previousEditableAssetIds),
    ),
  );
};

const chunkAssetIds = (assetIds: readonly number[]): number[][] => {
  const chunks: number[][] = [];
  for (let start = 0; start < assetIds.length; start += EDIT_PERMISSION_BATCH_SIZE) {
    chunks.push(assetIds.slice(start, start + EDIT_PERMISSION_BATCH_SIZE));
  }
  return chunks;
};

const getEditableAssetIdsInChunk = async (
  assetIds: readonly number[],
  userId: number,
): Promise<number[]> => {
  const response = await assetPermissionsApiClient.batchCheckAssetPermissions(
    assetIds.map((assetId) => ({
      assetId,
      subject: SubjectType.User,
      subjectId: userId.toString(),
      permissionType: AssetConsumerAction.Edit,
    })),
  );
  return assetIds.filter(
    (_, index) => response?.[index]?.value?.status === ApiPermissionStatus.HasPermission,
  );
};

const throwIfAllChunksRejected = (results: readonly PromiseSettledResult<number[]>[]) => {
  const rejections = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  if (rejections.length === results.length && rejections.length > 0) {
    throw rejections[0]?.reason;
  }
};

// A failed chunk keeps the previous decision, or stays editable so Configure can enforce Edit itself.
const getChunkEditableAssetIds = (
  chunk: readonly number[],
  result: PromiseSettledResult<number[]> | undefined,
  previousEditableAssetIds: ReadonlySet<number> | undefined,
): number[] => {
  if (result?.status === 'fulfilled') {
    return result.value;
  }
  return chunk.filter((assetId) => previousEditableAssetIds?.has(assetId) ?? true);
};

/**
 * Returns the asset IDs the signed-in user can edit.
 * Assets in a failed chunk keep their previous decision; the query errors only when every chunk fails.
 */
const useIpFamilyInventoryEditableAssetIds = ({
  assetIds,
  userId,
}: UseIpFamilyInventoryEditableAssetIdsParams) =>
  useQuery({
    queryKey: LIST_IP_FAMILY_INVENTORY_EDITABLE_ASSET_IDS(userId, assetIds),
    queryFn:
      userId == null
        ? skipToken
        : async ({ client, queryKey }) =>
            getEditableAssetIds(
              assetIds,
              userId,
              client.getQueryData<ReadonlySet<number>>(queryKey),
            ),
    enabled: userId != null && assetIds.length > 0,
  });

export default useIpFamilyInventoryEditableAssetIds;
