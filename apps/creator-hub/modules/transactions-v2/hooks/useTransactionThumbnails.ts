import { useMemo } from 'react';
import { type Query, useQueries } from '@tanstack/react-query';
import {
  RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum,
  type RobloxWebResponsesThumbnailsThumbnailResponse,
  RobloxWebResponsesThumbnailsThumbnailResponseStateEnum,
} from '@rbx/client-thumbnails/v1';
import { ThumbnailTargetType } from '@rbx/client-transaction-history-api/v1';
import { AssetThumbnailSize, getThumbnailsClient, ThumbnailFormat } from '@rbx/thumbnails';
import type { VirtualTransaction } from '../types';
import {
  getTransactionThumbnailKey,
  groupTransactionThumbnailTargets,
} from '../utils/transactionThumbnails';

const ThumbnailRequestTypes: Record<
  ThumbnailTargetType,
  RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum
> = {
  [ThumbnailTargetType.Asset]: RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.Asset,
  [ThumbnailTargetType.Bundle]:
    RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.BundleThumbnail,
  [ThumbnailTargetType.GamePass]: RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.GamePass,
  [ThumbnailTargetType.Universe]: RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.GameIcon,
  [ThumbnailTargetType.User]:
    RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.AvatarHeadShot,
  [ThumbnailTargetType.Group]: RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.GroupIcon,
};

const PendingPollIntervalMs = 2000;
const MaxPendingPolls = 5;

interface ThumbnailBatchResult {
  urls: ReadonlyMap<string, string>;
  hasPending: boolean;
}

const EmptyBatchResult: ThumbnailBatchResult = { urls: new Map(), hasPending: false };

const mapThumbnailResponses = (
  type: ThumbnailTargetType,
  targetIds: readonly number[],
  responses: readonly RobloxWebResponsesThumbnailsThumbnailResponse[],
): ThumbnailBatchResult => {
  const urls = new Map<string, string>();
  let hasPending = false;
  responses.forEach((response, index) => {
    if (response.state === RobloxWebResponsesThumbnailsThumbnailResponseStateEnum.Pending) {
      hasPending = true;
      return;
    }
    // Blocked, InReview, and Error responses carry placeholder art; the row fallback icon wins.
    if (
      response.state !== RobloxWebResponsesThumbnailsThumbnailResponseStateEnum.Completed ||
      !response.imageUrl
    ) {
      return;
    }
    const responseTargetId = response.targetId;
    const targetId =
      responseTargetId !== undefined && Number.isSafeInteger(responseTargetId)
        ? responseTargetId
        : targetIds[index];
    if (targetId === undefined) {
      return;
    }
    const key = getTransactionThumbnailKey({ type, id: targetId });
    if (key !== undefined) {
      urls.set(key, response.imageUrl);
    }
  });
  return { urls, hasPending };
};

const fetchThumbnailBatch = async (
  type: ThumbnailTargetType,
  targetIds: readonly number[],
): Promise<ThumbnailBatchResult> => {
  try {
    const { data } = await getThumbnailsClient().getBatchThumbnails(
      [...targetIds],
      ThumbnailRequestTypes[type],
      // eslint-disable-next-line no-underscore-dangle -- enum member is generated from the API size
      AssetThumbnailSize._150x150,
      ThumbnailFormat.webp,
      false,
    );
    return mapThumbnailResponses(type, targetIds, data ?? []);
  } catch {
    return EmptyBatchResult;
  }
};

const combineThumbnailResults = (
  results: readonly { data?: ThumbnailBatchResult }[],
): ReadonlyMap<string, string> => {
  const urls = new Map<string, string>();
  results.forEach(({ data }) => {
    data?.urls.forEach((url, key) => urls.set(key, url));
  });
  return urls;
};

const getPendingRefetchInterval = ({ state }: Query<ThumbnailBatchResult>): number | false =>
  state.data?.hasPending && state.dataUpdateCount <= MaxPendingPolls
    ? PendingPollIntervalMs
    : false;

const useTransactionThumbnails = (
  transactions: readonly VirtualTransaction[],
): ReadonlyMap<string, string> => {
  const batches = useMemo(
    () => Array.from(groupTransactionThumbnailTargets(transactions)),
    [transactions],
  );

  return useQueries({
    queries: batches.map(([type, targetIds]) => ({
      queryKey: ['transactionThumbnails', type, targetIds] as const,
      queryFn: () => fetchThumbnailBatch(type, targetIds),
      enabled: typeof window !== 'undefined' && targetIds.length > 0,
      refetchInterval: getPendingRefetchInterval,
    })),
    combine: combineThumbnailResults,
  });
};

export default useTransactionThumbnails;
