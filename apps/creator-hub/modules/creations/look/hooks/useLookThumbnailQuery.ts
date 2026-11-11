import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum,
  RobloxWebResponsesThumbnailsThumbnailBatchResponseStateEnum as BatchThumbnailState,
} from '@rbx/client-thumbnails/v1';
import type { QueueItem } from '@rbx/core';
import { BatchRequestFactory } from '@rbx/core';
import { AssetThumbnailSize, getThumbnailsClient, ThumbnailFormat } from '@rbx/thumbnails';

export type LookThumbnailStatus = 'loading' | 'completed' | 'inReview' | 'blocked' | 'unavailable';

export type LookThumbnail = {
  status: LookThumbnailStatus;
  imageUrl?: string;
};

type LookThumbnailResponse = {
  state: BatchThumbnailState;
  imageUrl?: string;
};

type LookThumbnailData = LookThumbnailResponse & {
  attempts: number;
};

const LOOK_THUMBNAIL_BATCH_SIZE = 50;
const LOOK_THUMBNAIL_MAX_ATTEMPTS = 10;
const LOOK_THUMBNAIL_MIN_RETRY_DELAY_MS = 500;
const LOOK_THUMBNAIL_MAX_RETRY_DELAY_MS = 30_000;

export const getLookThumbnailQueryKey = (lookId: number) => ['lookThumbnail', lookId] as const;

const isTransientState = (state: BatchThumbnailState) =>
  state === BatchThumbnailState.Pending || state === BatchThumbnailState.TemporarilyUnavailable;

const getRetryDelay = (attempt: number) =>
  Math.min(
    LOOK_THUMBNAIL_MAX_RETRY_DELAY_MS,
    LOOK_THUMBNAIL_MIN_RETRY_DELAY_MS * 2 ** (attempt - 1),
  );

const lookThumbnailBatchRequestFactory = new BatchRequestFactory<LookThumbnailResponse>();

const serializeLookId = (lookId: number): string => lookId.toString();

const processLookThumbnailBatch = async (items: QueueItem<LookThumbnailResponse>[]) => {
  const keysByTargetId = new Map<number, string>();
  const requestedItems = items.filter((item) => {
    const targetId = Number(item.key);
    if (keysByTargetId.has(targetId)) {
      return false;
    }
    keysByTargetId.set(targetId, item.key);
    return true;
  });
  const { data } = await getThumbnailsClient().getBatchThumbnails(
    requestedItems.map((item) => item.itemId),
    RobloxThumbnailsApisModelsThumbnailBatchRequestTypeEnum.Look,
    AssetThumbnailSize._150x150,
    ThumbnailFormat.webp,
    false,
  );
  const result: Record<string, LookThumbnailResponse> = {};
  data?.forEach(({ targetId, state, imageUrl }) => {
    const key = targetId == null ? undefined : keysByTargetId.get(targetId);
    if (key !== undefined && state !== undefined) {
      result[key] = { state, imageUrl };
    }
  });
  return result;
};

const lookThumbnailBatchRequester = lookThumbnailBatchRequestFactory.createRequestProcessor(
  processLookThumbnailBatch,
  serializeLookId,
  {
    batchSize: LOOK_THUMBNAIL_BATCH_SIZE,
    maxRetryAttempts: 0,
    getFailureCooldown: () => 0,
    processBatchWaitTime: 0,
  },
);

const fetchLookThumbnail = async (
  lookId: number,
  previous: LookThumbnailData | undefined,
): Promise<LookThumbnailData> => {
  lookThumbnailBatchRequester.invalidateItem(lookId);
  try {
    const response = await lookThumbnailBatchRequester.queueItem(lookId);
    const previousAttempts =
      previous !== undefined && isTransientState(previous.state) ? previous.attempts : 0;
    return { ...response, attempts: previousAttempts + 1 };
  } catch {
    throw new Error(`Look thumbnail request failed for look ${lookId}`);
  }
};

const getLookThumbnail = (
  response: LookThumbnailData | undefined,
  isError: boolean,
): LookThumbnail => {
  if (response === undefined) {
    return { status: isError ? 'unavailable' : 'loading' };
  }
  if (response.state === BatchThumbnailState.Completed && response.imageUrl) {
    return { status: 'completed', imageUrl: response.imageUrl };
  }
  if (response.state === BatchThumbnailState.InReview) {
    return { status: 'inReview' };
  }
  if (response.state === BatchThumbnailState.Blocked) {
    return { status: 'blocked' };
  }
  if (isTransientState(response.state) && response.attempts < LOOK_THUMBNAIL_MAX_ATTEMPTS) {
    return { status: 'loading' };
  }
  return { status: 'unavailable' };
};

const useLookThumbnailQuery = (lookId: number, enabled: boolean): LookThumbnail => {
  const queryClient = useQueryClient();
  const hasLookId = lookId > 0;
  const queryKey = getLookThumbnailQueryKey(lookId);
  const { data, isError } = useQuery({
    queryKey,
    queryFn: () => fetchLookThumbnail(lookId, queryClient.getQueryData(queryKey)),
    enabled: typeof window !== 'undefined' && enabled && hasLookId,
    retry: LOOK_THUMBNAIL_MAX_ATTEMPTS - 1,
    retryDelay: getRetryDelay,
    refetchInterval: (query) => {
      const response = query.state.data;
      if (
        response === undefined ||
        !isTransientState(response.state) ||
        response.attempts >= LOOK_THUMBNAIL_MAX_ATTEMPTS
      ) {
        return false;
      }
      return getRetryDelay(response.attempts);
    },
  });

  if (!hasLookId) {
    return { status: 'unavailable' };
  }
  return getLookThumbnail(data, isError);
};

export default useLookThumbnailQuery;
