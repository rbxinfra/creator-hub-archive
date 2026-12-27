import {
  CreatorWalletsApiError,
  CreatorWalletSanctionsScreeningStatus,
} from '@rbx/creator-wallets/core';
import type { WalletPersonaFailureReason, WalletPersonaScreeningOutcome } from './walletTelemetry';

// Browsers word a failed fetch or chunk load differently; only the category is logged, never the message.
const NetworkErrorMessage =
  /failed to fetch|networkerror|network request failed|load failed|loading chunk|failed to load chunk|dynamically imported module/i;
const NetworkErrorNames: ReadonlySet<string> = new Set(['FetchError', 'ChunkLoadError']);
const TimeoutErrorNames: ReadonlySet<string> = new Set(['TimeoutError', 'AbortError']);

const getHttpReason = (status: number): WalletPersonaFailureReason | null => {
  if (status >= 500) {
    return 'http_5xx';
  }
  return status >= 400 ? 'http_4xx' : null;
};

/** Persona's `onError` payload: an HTTP-like `status` (0 for client-side errors) and a fixed `code`. */
const isPersonaInquiryError = (error: unknown): error is { status: number; code: string } =>
  typeof error === 'object' &&
  error !== null &&
  !(error instanceof Error) &&
  'status' in error &&
  'code' in error &&
  typeof error.status === 'number' &&
  typeof error.code === 'string';

/** Maps a failure to a fixed category so telemetry never carries error messages or identifiers. */
export const getPersonaFailureReason = (error: unknown): WalletPersonaFailureReason => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'network';
  }
  if (error instanceof CreatorWalletsApiError) {
    return getHttpReason(error.status) ?? 'unknown';
  }
  if (isPersonaInquiryError(error)) {
    return getHttpReason(error.status) ?? 'persona_error';
  }
  if (error instanceof Error) {
    if (TimeoutErrorNames.has(error.name)) {
      return 'timeout';
    }
    if (
      NetworkErrorNames.has(error.name) ||
      (error instanceof TypeError && NetworkErrorMessage.test(error.message))
    ) {
      return 'network';
    }
  }
  return 'unknown';
};

const ScreeningOutcomes: Partial<
  Record<CreatorWalletSanctionsScreeningStatus, WalletPersonaScreeningOutcome>
> = {
  [CreatorWalletSanctionsScreeningStatus.Clear]: 'clear',
  [CreatorWalletSanctionsScreeningStatus.InReview]: 'in_review',
  [CreatorWalletSanctionsScreeningStatus.ActionRequired]: 'needs_input',
  [CreatorWalletSanctionsScreeningStatus.Invalid]: 'failed',
  [CreatorWalletSanctionsScreeningStatus.Blocked]: 'blocked',
  [CreatorWalletSanctionsScreeningStatus.Expired]: 'expired',
  [CreatorWalletSanctionsScreeningStatus.NotStarted]: 'not_started',
};

/** The telemetry outcome for a polled screening status, or `null` for transient ones such as starting. */
export const getPersonaScreeningOutcome = (
  status: CreatorWalletSanctionsScreeningStatus | undefined,
): WalletPersonaScreeningOutcome | null => (status && ScreeningOutcomes[status]) ?? null;
