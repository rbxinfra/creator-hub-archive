export enum ComputeFunctionUploadRejection {
  LimitReached = 'LimitReached',
  UniverseNotEnabled = 'UniverseNotEnabled',
}

export type ComputeFunctionUploadRejectionDetails =
  | { reason: ComputeFunctionUploadRejection.LimitReached; limit: number }
  | { reason: ComputeFunctionUploadRejection.UniverseNotEnabled };

// Matches the messages from creator-compute's ComputeFunctionUploadLimiter, which the upload
// operation returns as its error message. There is no structured error code for these yet.
const LimitReachedPattern = /reached the limit of (\d+) compute functions/;
const UniverseNotEnabledMessage = 'is not enabled for compute functions';

/** Returns the beta limit an upload was rejected for, or null for any other failure. */
export const getUploadRejection = (
  error: unknown,
): ComputeFunctionUploadRejectionDetails | null => {
  if (!(error instanceof Error)) {
    return null;
  }
  const limitMatch = LimitReachedPattern.exec(error.message);
  if (limitMatch) {
    return { reason: ComputeFunctionUploadRejection.LimitReached, limit: Number(limitMatch[1]) };
  }
  if (error.message.includes(UniverseNotEnabledMessage)) {
    return { reason: ComputeFunctionUploadRejection.UniverseNotEnabled };
  }
  return null;
};
