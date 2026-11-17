import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import type { QueueDetails } from '@modules/clients/creatorQueue';
import {
  addConsumerGroup,
  createQueue,
  deleteQueue,
  getQueue,
  listQueues,
  removeConsumerGroup,
  updateQueue,
} from '@modules/clients/creatorQueue';
import getQueueApiErrorStatus from '../utils/getQueueApiErrorStatus';
import type { QueueConfigFormValues } from '../utils/queueConfigForm';
import {
  getConsumerGroupChanges,
  toCreateQueueRequest,
  toUpdateQueueRequest,
} from '../utils/queueConfigForm';

export const getQueueListQueryKey = (universeId: number) =>
  ['creatorQueue', 'queueList', universeId] as const;

export const getQueueConfigQueryKey = (universeId: number, name: string) =>
  ['creatorQueue', 'queueConfig', universeId, name] as const;

export const queueListQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getQueueListQueryKey(universeId),
    queryFn: async () => (await listQueues(universeId)).queues,
    enabled: universeId > 0,
    retry: false,
  });

export const queueConfigQueryOptions = (universeId: number, name: string) =>
  queryOptions({
    queryKey: getQueueConfigQueryKey(universeId, name),
    queryFn: () => getQueue(universeId, name),
    retry: false,
  });

export const useQueueList = (universeId: number) => useQuery(queueListQueryOptions(universeId));

export const useQueueConfig = (
  universeId: number,
  name: string | undefined,
  options: { enabled?: boolean } = {},
) =>
  useQuery({
    ...queueConfigQueryOptions(universeId, name ?? ''),
    enabled: universeId > 0 && name != null && (options.enabled ?? true),
  });

export const useCreateQueue = (universeId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: QueueConfigFormValues) =>
      createQueue(universeId, toCreateQueueRequest(values)),
    onSuccess: (queue) => {
      queryClient.setQueryData(getQueueConfigQueryKey(universeId, queue.name), queue);
      return queryClient.invalidateQueries({ queryKey: getQueueListQueryKey(universeId) });
    },
  });
};

type SaveQueueVariables = {
  initial: QueueConfigFormValues;
  values: QueueConfigFormValues;
  /** Sends the retention even when unchanged, which retries applying it to the queue's topic. */
  reapplyRetention?: boolean;
};

const FIRST_CLIENT_ERROR_STATUS: number = StatusCodes.BAD_REQUEST;
const FIRST_SERVER_ERROR_STATUS: number = StatusCodes.INTERNAL_SERVER_ERROR;

const isClientErrorStatus = (status: number | undefined) =>
  status != null && status >= FIRST_CLIENT_ERROR_STATUS && status < FIRST_SERVER_ERROR_STATUS;

/**
 * Applies consumer group changes, then retention, visibility timeout, and max redeliveries, in one
 * save. A failed save refetches the queue only when the server may have kept some of it: a group
 * change went through, or the update failed with a server or network error. A 502 from the update
 * means the settings were stored but the retention didn't reach the queue's topic. A save that
 * changed nothing keeps the user's unsaved edits.
 */
export const useSaveQueue = (universeId: number, name: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      initial,
      values,
      reapplyRetention = false,
    }: SaveQueueVariables): Promise<QueueDetails> => {
      let hasAppliedGroupChange = false;
      let hasAttemptedUpdate = false;
      try {
        for (const change of getConsumerGroupChanges(
          initial.consumerGroups,
          values.consumerGroups,
        )) {
          if (change.type === 'add') {
            await addConsumerGroup(universeId, name, change.group);
          } else {
            await removeConsumerGroup(universeId, name, change.group);
          }
          hasAppliedGroupChange = true;
        }
        const updateRequest =
          toUpdateQueueRequest(initial, values) ??
          (reapplyRetention && values.retentionSeconds != null
            ? { retentionSeconds: values.retentionSeconds }
            : null);
        if (updateRequest == null) {
          return await getQueue(universeId, name);
        }
        hasAttemptedUpdate = true;
        return await updateQueue(universeId, name, updateRequest);
      } catch (error) {
        const mayHaveStoredUpdate =
          hasAttemptedUpdate && !isClientErrorStatus(getQueueApiErrorStatus(error));
        if (hasAppliedGroupChange || mayHaveStoredUpdate) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: getQueueListQueryKey(universeId) }),
            queryClient.invalidateQueries({ queryKey: getQueueConfigQueryKey(universeId, name) }),
          ]);
        }
        throw error;
      }
    },
    onSuccess: (queue) => {
      queryClient.setQueryData(getQueueConfigQueryKey(universeId, name), queue);
      return queryClient.invalidateQueries({ queryKey: getQueueListQueryKey(universeId) });
    },
  });
};

export const useDeleteQueue = (universeId: number, name: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteQueue(universeId, name),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: getQueueConfigQueryKey(universeId, name) });
      return queryClient.invalidateQueries({ queryKey: getQueueListQueryKey(universeId) });
    },
  });
};
