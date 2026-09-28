/* oxlint-disable typescript/no-unsafe-enum-comparison -- HTTP status from Response is a bare number; StatusCodes members are the same numeric values. */
import { StatusCodes } from '@rbx/core';
import { getResponseFromError } from '../Questionnaire/clients/getResponseFromError';

const getStatusFromError = (error: unknown): number | undefined => {
  if (error instanceof Error && error.cause !== undefined) {
    const causeStatus = getStatusFromError(error.cause);
    if (causeStatus !== undefined) {
      return causeStatus;
    }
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

export const HttpStatusFallbackTranslationKey = {
  Unexpected: 'Error.Unexpected',
  Unauthorized: 'Error.Unauthorized',
  Forbidden: 'Error.Forbidden',
  NotFound: 'Error.NotFound',
  TooManyRequests: 'Error.TooManyRequests',
  BadRequest: 'Error.BadRequest',
} as const;

// Domain-specific error codes (waiting period, configure-universe) have to be mapped before this.
export const getHttpStatusFallbackTranslationKey = (error: unknown): string => {
  const status = getStatusFromError(error);

  if (status === undefined) {
    return HttpStatusFallbackTranslationKey.Unexpected;
  }
  if (status === StatusCodes.UNAUTHORIZED) {
    return HttpStatusFallbackTranslationKey.Unauthorized;
  }
  if (status === StatusCodes.FORBIDDEN) {
    return HttpStatusFallbackTranslationKey.Forbidden;
  }
  if (status === StatusCodes.NOT_FOUND) {
    return HttpStatusFallbackTranslationKey.NotFound;
  }
  if (status === StatusCodes.TOO_MANY_REQUESTS) {
    return HttpStatusFallbackTranslationKey.TooManyRequests;
  }
  if (status >= 400 && status < 500) {
    return HttpStatusFallbackTranslationKey.BadRequest;
  }

  return HttpStatusFallbackTranslationKey.Unexpected;
};
