import type {
  CreateQueueRequest,
  ListQueuesResponse,
  QueueDetails,
  UpdateQueueRequest,
} from '@rbx/client-creator-queue-api/v1';
import { QueueConfigApi, QueueType } from '@rbx/client-creator-queue-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type { CreateQueueRequest, ListQueuesResponse, QueueDetails, UpdateQueueRequest };
export { QueueType };

const queueConfigApi = new QueueConfigApi(createClientConfiguration('creator-queue-api', 'bedev2'));

export const listQueues = (universeId: number): Promise<ListQueuesResponse> =>
  queueConfigApi.queueConfigList({ universeId });

export const getQueue = (universeId: number, name: string): Promise<QueueDetails> =>
  queueConfigApi.queueConfigGet({ universeId, name });

export const createQueue = (
  universeId: number,
  createQueueRequest: CreateQueueRequest,
): Promise<QueueDetails> => queueConfigApi.queueConfigCreate({ universeId, createQueueRequest });

export const updateQueue = (
  universeId: number,
  name: string,
  updateQueueRequest: UpdateQueueRequest,
): Promise<QueueDetails> =>
  queueConfigApi.queueConfigUpdate({ universeId, name, updateQueueRequest });

export const deleteQueue = (universeId: number, name: string): Promise<void> =>
  queueConfigApi.queueConfigDelete({ universeId, name });

export const addConsumerGroup = (
  universeId: number,
  name: string,
  group: string,
): Promise<QueueDetails> => queueConfigApi.queueConfigCreateGroup({ universeId, name, group });

export const removeConsumerGroup = (
  universeId: number,
  name: string,
  group: string,
): Promise<void> => queueConfigApi.queueConfigDeleteGroup({ universeId, name, group });
