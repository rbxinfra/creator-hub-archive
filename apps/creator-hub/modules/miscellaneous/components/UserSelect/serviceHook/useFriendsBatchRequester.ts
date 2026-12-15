import { useCallback } from 'react';
import type { QueueItem } from '@rbx/core';
import { BatchRequestFactory } from '@rbx/core';
import { useAuthentication } from '@modules/authentication/providers';
import friendsApiClient from '@modules/clients/friends';

interface BatchRequester {
  queueItem: (item: number) => Promise<boolean>;
  invalidateItem: (item: number) => void;
}

const idSerializer = (id?: number): string => {
  return id?.toString() ?? '';
};

const batchRequestProperties = {
  processBatchWaitTime: 0,
  maxRetryAttempts: 1,
  batchSize: 100,
  maxConcurrentBatches: 10,
  getFailureCooldown: () => 300,
};

const batchRequesterCache = new Map<number, BatchRequester>();

const friendsBatchRequestFactory = new BatchRequestFactory<boolean>();

const createFriendsBatchRequester = (userId: number): BatchRequester => {
  const batchProcessor = async (ids: QueueItem<boolean>[]) => {
    const friends = await friendsApiClient.getWhichUsersAreFriendsOfUser(
      userId,
      ids.map((item) => item.itemId),
    );
    const allFriends = new Set(friends?.friendsId);
    const result: Record<string, boolean> = {};
    ids.forEach((item) => {
      result[item.key] = allFriends.has(item.itemId);
    });
    return result;
  };
  const batchRequester = friendsBatchRequestFactory.createRequestProcessor(
    batchProcessor,
    idSerializer,
    batchRequestProperties,
  );
  batchRequesterCache.set(userId, batchRequester);
  return batchRequester;
};

const useFriendsBatchRequester = () => {
  const { user } = useAuthentication();
  const batchRequester = user?.id
    ? (batchRequesterCache.get(user.id) ?? createFriendsBatchRequester(user.id))
    : undefined;

  return useCallback(
    (friendId: number): Promise<boolean> =>
      batchRequester?.queueItem(friendId) ?? Promise.resolve(false),
    [batchRequester],
  );
};

export default useFriendsBatchRequester;
