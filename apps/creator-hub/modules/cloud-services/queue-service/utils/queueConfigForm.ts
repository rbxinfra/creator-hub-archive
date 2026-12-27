import type {
  CreateQueueRequest,
  QueueDetails,
  UpdateQueueRequest,
} from '@modules/clients/creatorQueue';
import { QueueType } from '@modules/clients/creatorQueue';
import {
  DEFAULT_CONSUMER_GROUP,
  DEFAULT_MAX_REDELIVERIES,
  DEFAULT_RETENTION_SECONDS,
  DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
  MAX_QUEUE_RESOURCE_NAME_LENGTH,
  MILLISECONDS_PER_SECOND,
} from '../constants/queueConfigLimits';

export type QueueConfigFormValues = {
  name: string;
  queueType: QueueType;
  retentionSeconds: number | null;
  visibilityTimeoutSeconds: number | null;
  /** `null` when the queue has no redelivery limit, which only queues created before the limit existed have. */
  maxRedeliveries: number | null;
  consumerGroups: string[];
};

export type ConsumerGroupChange = { type: 'add' | 'remove'; group: string };

// Matches the service's naming rule for queue and consumer group names, which are URL path segments.
const QUEUE_RESOURCE_NAME_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;

export const isValidQueueResourceName = (name: string): boolean =>
  name.length <= MAX_QUEUE_RESOURCE_NAME_LENGTH && QUEUE_RESOURCE_NAME_PATTERN.test(name);

export const getDefaultQueueConfigFormValues = (): QueueConfigFormValues => ({
  name: '',
  queueType: QueueType.Standard,
  retentionSeconds: DEFAULT_RETENTION_SECONDS,
  visibilityTimeoutSeconds: DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
  maxRedeliveries: DEFAULT_MAX_REDELIVERIES,
  consumerGroups: [DEFAULT_CONSUMER_GROUP],
});

const millisecondsToSeconds = (milliseconds: number): number =>
  milliseconds / MILLISECONDS_PER_SECOND;

const secondsToMilliseconds = (seconds: number): number =>
  Math.round(seconds * MILLISECONDS_PER_SECOND);

export const queueDetailsToFormValues = (queue: QueueDetails): QueueConfigFormValues => ({
  name: queue.name,
  queueType: queue.queueType ?? QueueType.Standard,
  retentionSeconds: queue.retentionSeconds ?? null,
  visibilityTimeoutSeconds:
    queue.visibilityTimeoutMs == null ? null : millisecondsToSeconds(queue.visibilityTimeoutMs),
  maxRedeliveries: queue.maxRedeliveries ?? null,
  consumerGroups: [...queue.consumerGroups],
});

export const toCreateQueueRequest = (values: QueueConfigFormValues): CreateQueueRequest => ({
  name: values.name,
  queueType: values.queueType,
  retentionSeconds: values.retentionSeconds ?? DEFAULT_RETENTION_SECONDS,
  consumerGroups: values.consumerGroups,
  visibilityTimeoutMs: secondsToMilliseconds(
    values.visibilityTimeoutSeconds ?? DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
  ),
  maxRedeliveries: values.maxRedeliveries ?? DEFAULT_MAX_REDELIVERIES,
});

/**
 * Returns only the fields that changed, or `null` when retention, visibility timeout, and max
 * redeliveries are unchanged.
 */
export const toUpdateQueueRequest = (
  initial: QueueConfigFormValues,
  values: QueueConfigFormValues,
): UpdateQueueRequest | null => {
  const request: UpdateQueueRequest = {};
  if (values.retentionSeconds != null && values.retentionSeconds !== initial.retentionSeconds) {
    request.retentionSeconds = values.retentionSeconds;
  }
  if (
    values.visibilityTimeoutSeconds != null &&
    values.visibilityTimeoutSeconds !== initial.visibilityTimeoutSeconds
  ) {
    request.visibilityTimeoutMs = secondsToMilliseconds(values.visibilityTimeoutSeconds);
  }
  if (values.maxRedeliveries != null && values.maxRedeliveries !== initial.maxRedeliveries) {
    request.maxRedeliveries = values.maxRedeliveries;
  }
  return Object.keys(request).length > 0 ? request : null;
};

/**
 * Orders consumer group adds and removes so the queue always keeps at least one group and never
 * holds more groups than before or after the save, since the service enforces both limits per call.
 */
export const getConsumerGroupChanges = (
  initialGroups: readonly string[],
  nextGroups: readonly string[],
): ConsumerGroupChange[] => {
  const removals = initialGroups.filter((group) => !nextGroups.includes(group));
  const additions = nextGroups.filter((group) => !initialGroups.includes(group));
  const changes: ConsumerGroupChange[] = [];
  let groupCount = initialGroups.length;
  while (removals.length > 0 || additions.length > 0) {
    const nextRemoval = removals[0];
    if (nextRemoval !== undefined && (groupCount > 1 || additions.length === 0)) {
      changes.push({ type: 'remove', group: nextRemoval });
      removals.shift();
      groupCount -= 1;
    } else {
      const nextAddition = additions.shift();
      if (nextAddition === undefined) {
        break;
      }
      changes.push({ type: 'add', group: nextAddition });
      groupCount += 1;
    }
  }
  return changes;
};
