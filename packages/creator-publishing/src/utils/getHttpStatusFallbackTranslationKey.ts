/* oxlint-disable typescript/no-unsafe-enum-comparison -- HTTP status from Response is a bare number; StatusCodes members are the same numeric values. */
import { StatusCodes } from '@rbx/core';
import { getResponseFromError } from '../Questionnaire/clients/getResponseFromError';

const getStatusFromError = (error: unknown): number | undefined => {
  if (error instanceof Error && error.cause !== undefined) {
    return getStatusFromError(error.cause);
  }

  const responseStatus = getResponseFromError(error)?.status;
  if (typeof responseStatus === 'number') {
    return responseStatus;
  }

  if (error && typeof error === 'object' && 'status' in error) {
    const { status } = error;
    return typeof status === 'number' ? status : undefined;
  }

  return undefined;
};

// Domain-specific error codes (waiting period, configure-universe) have to be mapped before this.
export const getHttpStatusFallbackTranslationKey = (error: unknown): string => {
  const status = getStatusFromError(error);

  if (status === undefined) {
    return 'Error.Unexpected';
  }
  if (status === StatusCodes.UNAUTHORIZED) {
    return 'Error.Unauthorized';
  }
  if (status === StatusCodes.FORBIDDEN) {
    return 'Error.Forbidden';
  }
  if (status === StatusCodes.NOT_FOUND) {
    return 'Error.NotFound';
  }
  if (status === StatusCodes.TOO_MANY_REQUESTS) {
    return 'Error.TooManyRequests';
  }
  if (status >= 400 && status < 500) {
    return 'Error.BadRequest';
  }

  return 'Error.Unexpected';
};
