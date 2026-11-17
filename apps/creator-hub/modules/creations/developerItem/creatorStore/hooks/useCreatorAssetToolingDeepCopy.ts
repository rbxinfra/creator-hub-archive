import { useCallback } from 'react';
import type { GetDeepCopyOperationStatusResponse } from '@rbx/client-creator-asset-tooling-api/v1';
import {
  OperationStatus,
  ErrorCode,
  CreateDeepCopyResponseFromJSON,
} from '@rbx/client-creator-asset-tooling-api/v1';
import creatorAssetToolingClient from '@modules/clients/creatorAssetTooling';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
// Exponential backoff: 5, 5+1, 5+2, 5+4, 5+8, ... (capped by maxBackoffSeconds)
const OPERATION_STATUS_POLLING_MAX_RETRIES = 8;
const OPERATION_STATUS_POLLING_BASE_DELAY_SECONDS = 5;
const OPERATION_STATUS_POLLING_MAX_BACKOFF_SECONDS = 20;
const API_CALL_MAX_RETRIES = 3;
const API_CALL_RETRY_DELAY_MS = 1000;
const MILLISECONDS_PER_SECOND = 1000;

// Client errors that can succeed on retry, unlike a rejected request
const RETRYABLE_CLIENT_ERROR_STATUSES = new Set([408, 429]);

// Regex pattern to split error messages by common delimiters
const ERROR_MESSAGE_DELIMITER_PATTERN = /[,;|\s]+/;

// Not in the generated ErrorCode enum until the client is regenerated after creator-asset-tooling#114
const OPERATION_ALREADY_IN_PROGRESS_ERROR_CODE = 'OperationAlreadyInProgress';

export interface DeepCopyResponse extends GetDeepCopyOperationStatusResponse {
  parsedErrorCodes?: ErrorCode[];
}

export interface CreatorAssetToolingDeepCopyContext {
  /**
   * Resolves with an InProgress status if the copy is still running when polling gives up.
   */
  deepCopyAndWait: (params: {
    sourceAssetId: number;
    destinationAssetName: string;
    onAlreadyInProgress?: () => void;
  }) => Promise<DeepCopyResponse>;
}

/**
 * Parses ErrorCodes from the operationErrorMessage string.
 * The backend joins error codes with commas, e.g., "AssetNotFound,InvalidRequest"
 * This function splits by delimiters and matches against known ErrorCode values.
 */
function parseErrorCodesFromMessage(message: string | null | undefined): ErrorCode[] {
  if (!message) {
    return [];
  }

  const knownErrorCodes = Object.values(ErrorCode);
  const segments = message
    .split(ERROR_MESSAGE_DELIMITER_PATTERN)
    .map((s) => s.trim())
    .filter(Boolean); // Remove empty segments

  return knownErrorCodes.filter((code) => segments.includes(code));
}

function isRejectedRequestError(error: unknown): boolean {
  const status = getResponseFromError(error)?.status;
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    !RETRYABLE_CLIENT_ERROR_STATUSES.has(status)
  );
}

/**
 * Returns the operation ID of the user's existing deep copy if the create request was rejected
 * with a 409 because one is already in progress.
 */
async function getInProgressOperationIdFromError(error: unknown): Promise<string | null> {
  const response = getResponseFromError(error);
  if (response?.status !== 409) {
    return null;
  }

  try {
    const { operationId, operationError } = CreateDeepCopyResponseFromJSON(await response.json());
    const errorCode: string | undefined = operationError?.operationErrorCode;
    return errorCode === OPERATION_ALREADY_IN_PROGRESS_ERROR_CODE && operationId
      ? operationId
      : null;
  } catch {
    return null;
  }
}

const useCreatorAssetToolingDeepCopy = (
  maxRetries: number = OPERATION_STATUS_POLLING_MAX_RETRIES,
  baseDelaySeconds: number = OPERATION_STATUS_POLLING_BASE_DELAY_SECONDS,
  maxBackoffSeconds: number = OPERATION_STATUS_POLLING_MAX_BACKOFF_SECONDS,
): CreatorAssetToolingDeepCopyContext => {
  const withRetry = useCallback(
    async <T>(
      fn: () => Promise<T>,
      shouldRetry: (error: unknown) => boolean = () => true,
    ): Promise<T> => {
      let lastError: unknown;

      for (let attempt = 0; attempt <= API_CALL_MAX_RETRIES; attempt += 1) {
        try {
          return await fn();
        } catch (error) {
          lastError = error;
          if (!shouldRetry(error)) {
            break;
          }
          if (attempt < API_CALL_MAX_RETRIES) {
            await new Promise<void>((resolve) => {
              setTimeout(resolve, API_CALL_RETRY_DELAY_MS);
            });
          }
        }
      }

      throw lastError;
    },
    [],
  );

  const pollForCompletedOperation = useCallback(
    async function poll(
      operationId: string,
      currentAttempt = 0,
    ): Promise<GetDeepCopyOperationStatusResponse> {
      const statusResponse = await withRetry(() =>
        creatorAssetToolingClient.getOperationStatus(operationId),
      );

      if (statusResponse?.status !== OperationStatus.InProgress) {
        return statusResponse;
      }

      if (currentAttempt > maxRetries) {
        // The copy can keep running long after we stop polling, so this isn't a failure
        return statusResponse;
      }

      // Backoff sequence:
      // attempt 0: 5
      // attempt 1: 5 + 1
      // attempt 2: 5 + 2
      // attempt 3: 5 + 4
      // attempt 4: 5 + 8
      // ...
      const incremental = currentAttempt === 0 ? 0 : 2 ** (currentAttempt - 1);
      const delaySeconds = Math.min(baseDelaySeconds + incremental, maxBackoffSeconds);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, MILLISECONDS_PER_SECOND * delaySeconds);
      });
      return poll(operationId, currentAttempt + 1);
    },
    [baseDelaySeconds, maxBackoffSeconds, maxRetries, withRetry],
  );

  const startDeepCopy = useCallback(
    async (
      sourceAssetId: number,
      destinationAssetName: string,
    ): Promise<{ operationId: string; isAlreadyInProgress: boolean }> => {
      try {
        const createDeepCopyResponse = await withRetry(
          () =>
            creatorAssetToolingClient.createDeepCopy({
              sourceAssetId,
              destinationAssetName,
            }),
          // Retrying a rejected request won't change the outcome
          (error) => !isRejectedRequestError(error),
        );

        if (!createDeepCopyResponse?.operationId || createDeepCopyResponse?.operationError) {
          throw new Error(
            createDeepCopyResponse?.operationError?.operationErrorMessage ??
              'Failed to start deep copy operation.',
          );
        }

        return { operationId: createDeepCopyResponse.operationId, isAlreadyInProgress: false };
      } catch (error) {
        const inProgressOperationId = await getInProgressOperationIdFromError(error);
        if (inProgressOperationId) {
          return { operationId: inProgressOperationId, isAlreadyInProgress: true };
        }
        throw error;
      }
    },
    [withRetry],
  );

  const deepCopyAndWait = useCallback(
    async (params: {
      sourceAssetId: number;
      destinationAssetName: string;
      onAlreadyInProgress?: () => void;
    }): Promise<DeepCopyResponse> => {
      const { sourceAssetId, destinationAssetName, onAlreadyInProgress } = params;
      const { operationId, isAlreadyInProgress } = await startDeepCopy(
        sourceAssetId,
        destinationAssetName,
      );
      if (isAlreadyInProgress) {
        onAlreadyInProgress?.();
      }

      const response = await pollForCompletedOperation(operationId);

      const parsedErrorCodes = parseErrorCodesFromMessage(
        response.operationError?.operationErrorMessage,
      );

      return {
        ...response,
        parsedErrorCodes,
      };
    },
    [pollForCompletedOperation, startDeepCopy],
  );

  return { deepCopyAndWait };
};

export default useCreatorAssetToolingDeepCopy;
