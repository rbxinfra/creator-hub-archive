import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import {
  getAnalyticsQueryRetryDelay,
  shouldRetryCoreAnalyticsQuery,
} from '@rbx/creator-analytics/core';
import type { AnalyticsQueryExecutionContext } from './analyticsQueryTypes';
import type {
  AnalyticsQueryId,
  MappedAnalyticsQueryExecutionResult,
} from './useMappedAnalyticsQuery';

const retryDelay: (failureCount: number, error: unknown) => number = getAnalyticsQueryRetryDelay;

const wait = async (duration: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, duration);
    const onAbort = (): void => {
      clearTimeout(timeoutId);
      try {
        throwIfAborted(signal);
      } catch (error) {
        reject(error);
      }
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });

const requestWithNetworkRetry = async <Id extends AnalyticsQueryId, Data>(
  id: Id,
  request: (id: Id) => Promise<Data | null>,
  signal: AbortSignal,
): Promise<Data | null> => {
  let failureCount = 0;
  while (true) {
    throwIfAborted(signal);
    try {
      const result = await request(id);
      throwIfAborted(signal);
      return result;
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
      if (!shouldRetryCoreAnalyticsQuery(failureCount, error)) {
        throw error;
      }
      await wait(retryDelay(failureCount, error), signal);
      failureCount += 1;
    }
  }
};

/**
 * Executes independent per-ID work without discarding successful siblings.
 */
const settleMappedAnalyticsRequests = async <Id extends AnalyticsQueryId, Data>(
  ids: readonly Id[],
  request: (id: Id) => Promise<Data | null>,
  { signal }: Pick<AnalyticsQueryExecutionContext, 'signal'>,
): Promise<MappedAnalyticsQueryExecutionResult<Id, Data>> => {
  const settled = await Promise.allSettled(
    ids.map((id) => requestWithNetworkRetry(id, request, signal)),
  );
  throwIfAborted(signal);
  const data = new Map<Id, Data | null>();
  const errorsById = new Map<Id, unknown>();

  settled.forEach((result, index) => {
    const id = ids[index];
    if (id === undefined) {
      return;
    }
    if (result.status === 'fulfilled') {
      data.set(id, result.value);
    } else {
      errorsById.set(id, result.reason);
    }
  });

  return {
    data,
    errorsById,
  };
};

export default settleMappedAnalyticsRequests;
