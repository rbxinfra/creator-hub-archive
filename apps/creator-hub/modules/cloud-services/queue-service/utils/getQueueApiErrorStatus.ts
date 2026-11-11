import type { ResponseError } from '@rbx/clients-core';

const isResponseError = (error: unknown): error is ResponseError =>
  error instanceof Error && error.name === 'ResponseError' && 'response' in error;

/** HTTP status of a failed creator-queue-api call, or `undefined` for network and client errors. */
const getQueueApiErrorStatus = (error: unknown): number | undefined =>
  isResponseError(error) ? error.response.status : undefined;

export default getQueueApiErrorStatus;
