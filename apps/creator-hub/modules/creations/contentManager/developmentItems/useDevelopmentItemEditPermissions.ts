import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ApiPermissionStatus,
  AssetConsumerAction,
  ErrorCode,
  SubjectType,
} from '@rbx/client-asset-permissions-api/v1';
import assetPermissionsApiClient from '@modules/clients/assetPermissions';
import {
  isDevelopmentItemPageEditGated,
  type DevelopmentItemsInventoryItem,
} from './developmentItemsInventoryUtils';

const EDIT_PERMISSIONS_STALE_TIME_MS = 30_000;
const EDIT_PERMISSIONS_BATCH_SIZE = 50;

const EMPTY_EDITABLE_ASSET_IDS: ReadonlySet<number> = new Set();

const DENIED_STATUSES: ReadonlySet<ApiPermissionStatus> = new Set([
  ApiPermissionStatus.NoPermission,
  ApiPermissionStatus.AssetNotFound,
]);

export const developmentItemEditPermissionsQueryKey = (
  userId: number | undefined,
  assetIds: readonly number[],
) => ['development-item-edit-permissions', userId, assetIds] as const;

/**
 * IDs of shared Voices whose Configure links are not denied by the Edit check.
 * On errors, keep the last decision for this user and item set. Without one, Configure
 * enforces Edit itself, so the item keeps its link.
 */
const useDevelopmentItemEditPermissions = (
  items: readonly DevelopmentItemsInventoryItem[],
  userId: number | undefined,
) => {
  const assetIds = useMemo(
    () =>
      [...new Set(items.filter(isDevelopmentItemPageEditGated).map(({ assetId }) => assetId))].sort(
        (left, right) => left - right,
      ),
    [items],
  );

  return useQuery<ReadonlySet<number>>({
    queryKey: developmentItemEditPermissionsQueryKey(userId, assetIds),
    queryFn: async ({ client, queryKey }) => {
      if (userId == null) {
        return EMPTY_EDITABLE_ASSET_IDS;
      }
      const batches: number[][] = [];
      for (let index = 0; index < assetIds.length; index += EDIT_PERMISSIONS_BATCH_SIZE) {
        batches.push(assetIds.slice(index, index + EDIT_PERMISSIONS_BATCH_SIZE));
      }
      const responses = await Promise.allSettled(
        batches.map((batch) =>
          assetPermissionsApiClient.batchCheckAssetPermissions(
            batch.map((assetId) => ({
              assetId,
              subject: SubjectType.User,
              subjectId: userId.toString(),
              permissionType: AssetConsumerAction.Edit,
            })),
          ),
        ),
      );
      // Keep query retries for a total outage, but never discard a successful batch's denials.
      const failedResponse = responses.find((response) => response.status === 'rejected');
      if (failedResponse != null && responses.every((response) => response.status === 'rejected')) {
        throw failedResponse.reason;
      }

      const previous = client.getQueryData<ReadonlySet<number>>(queryKey);
      const editableAssetIds = new Set<number>();
      batches.forEach((batch, batchIndex) => {
        const response = responses[batchIndex];
        const results = response?.status === 'fulfilled' ? response.value : undefined;
        batch.forEach((assetId, index) => {
          const result = results?.at(index);
          // The batch API reports missing assets as per-item errors, not just statuses.
          const error = result?.error;
          if (error != null && 'code' in error && error.code === ErrorCode.AssetNotFound) {
            return;
          }
          const status = result?.value?.status;
          const showLink =
            status == null ? (previous?.has(assetId) ?? true) : !DENIED_STATUSES.has(status);
          if (showLink) {
            editableAssetIds.add(assetId);
          }
        });
      });
      return editableAssetIds;
    },
    enabled: userId != null && assetIds.length > 0,
    placeholderData: EMPTY_EDITABLE_ASSET_IDS,
    staleTime: EDIT_PERMISSIONS_STALE_TIME_MS,
  });
};

export default useDevelopmentItemEditPermissions;
