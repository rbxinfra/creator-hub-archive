import {
  CustomDashboardNotAvailableError,
  CustomDashboardNotFoundError,
  CustomDashboardPermissionDeniedError,
  CustomDashboardQuotaExceededError,
  CustomDashboardServiceError,
  CustomDashboardStorageWriteError,
  CustomDashboardUnauthenticatedError,
  CustomDashboardValidationError,
  CustomDashboardVersionConflictError,
} from '../errors';
import { CustomDashboardsApiRequestError } from './customDashboardsApiClient';

function normaliseReason(message: string | undefined): string {
  return (message ?? '').toUpperCase().replaceAll('-', '_');
}

function apiMessage(error: CustomDashboardsApiRequestError): string | undefined {
  return [
    error.body?.errors?.[0]?.message,
    error.body?.message,
    error.body?.error?.message,
    error.message,
  ].find((candidate) => candidate?.trim());
}

function classifyApiError(
  status: number,
  reason: string,
  message: string | undefined,
  dashboardId: string | undefined,
): Error | undefined {
  if (status === 404 || reason.includes('NOT_FOUND')) {
    return new CustomDashboardNotFoundError(dashboardId ?? 'unknown');
  }

  if (status === 409 || reason.includes('VERSION_CONFLICT') || reason.includes('CONFLICT')) {
    return new CustomDashboardVersionConflictError(dashboardId ?? 'unknown');
  }

  if (
    status === 429 ||
    reason.includes('QUOTA_EXCEEDED') ||
    reason.includes('RESOURCE_EXHAUSTED')
  ) {
    return new CustomDashboardQuotaExceededError(message);
  }

  if (status === 401 || reason.includes('UNAUTHENTICATED')) {
    return new CustomDashboardUnauthenticatedError(message);
  }

  if (status === 403 || reason.includes('PERMISSION_DENIED')) {
    return new CustomDashboardPermissionDeniedError(message);
  }

  if (
    status === 400 ||
    reason.includes('VALIDATION_FAILED') ||
    reason.includes('INVALID_ARGUMENT')
  ) {
    return new CustomDashboardValidationError('document', message ?? 'Invalid custom dashboard.');
  }

  if (status === 503 || reason.includes('UNAVAILABLE')) {
    return new CustomDashboardNotAvailableError();
  }

  return undefined;
}

export function mapCustomDashboardsApiError(error: unknown, dashboardId?: string): Error {
  if (error instanceof CustomDashboardServiceError) {
    return error;
  }

  if (!(error instanceof CustomDashboardsApiRequestError)) {
    return new CustomDashboardStorageWriteError(error);
  }

  const message = apiMessage(error);
  const detailReason = error.body?.errors?.[0]?.details?.reason ?? error.body?.reason;
  // Gateway numeric codes are not dashboard reasons. Structured service reasons
  // and HTTP status take precedence over legacy free-text message matching.
  const reason = normaliseReason(
    `${error.body?.error?.status ?? ''} ${typeof detailReason === 'string' ? detailReason : ''}`,
  );

  return (
    classifyApiError(error.status, reason, message, dashboardId) ??
    classifyApiError(0, normaliseReason(message), message, dashboardId) ??
    new CustomDashboardStorageWriteError(error)
  );
}
