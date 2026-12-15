import { ResponseError } from '@rbx/clients-core';
import { KycPrerequisite } from './types';

/**
 * The generated client throws `ResponseError` from `@rbx/clients-core` on
 * any non-2xx, which carries the raw `Response` and nothing else. This
 * flattens it into status, statusText and a parsed body so callers can
 * branch on a status code without awaiting the body themselves.
 */
export class CreatorWalletsApiError extends Error {
  status: number;

  statusText: string;

  body: unknown;

  constructor(status: number, statusText: string, body: unknown) {
    super(`Creator Wallets API error: ${status} ${statusText}`);
    this.name = 'CreatorWalletsApiError';
    this.status = status;
    this.statusText = statusText;
    this.body = body;
  }
}

function isResponseError(err: unknown): err is ResponseError {
  return (
    err instanceof ResponseError ||
    (err instanceof Error &&
      err.name === 'ResponseError' &&
      'response' in err &&
      err.response instanceof Response)
  );
}

const KycPrerequisitesNotMetTypeSuffix = '.KycPrerequisitesNotMet';

const KnownKycPrerequisites: ReadonlySet<string> = new Set(
  Object.values(KycPrerequisite).filter((value) => value !== KycPrerequisite.Invalid),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isKycPrerequisite(value: unknown): value is KycPrerequisite {
  return typeof value === 'string' && KnownKycPrerequisites.has(value);
}

/**
 * `InitializeKycEmbedding` rejects with gRPC `FailedPrecondition` and a
 * `KycPrerequisitesNotMet` entry in the `google.rpc.Status` details when the
 * creator has skipped an onboarding step. Returns the unmet prerequisites so
 * callers can route back to that step, or `null` for any other failure.
 * Unknown prerequisite values are dropped so a newer server cannot route a
 * caller somewhere it does not understand.
 */
export function getUnmetKycPrerequisites(err: unknown): KycPrerequisite[] | null {
  if (!(err instanceof CreatorWalletsApiError) || !isRecord(err.body)) {
    return null;
  }
  const { details } = err.body;
  if (!Array.isArray(details)) {
    return null;
  }
  for (const detail of details) {
    if (!isRecord(detail) || !Array.isArray(detail.unmetPrerequisites)) {
      continue;
    }
    const type = detail['@type'];
    if (typeof type === 'string' && !type.endsWith(KycPrerequisitesNotMetTypeSuffix)) {
      continue;
    }
    const unmet = detail.unmetPrerequisites.filter(isKycPrerequisite);
    if (unmet.length > 0) {
      return unmet;
    }
  }
  return null;
}

const WithdrawalLimitExceededMessage = 'Withdrawal amount exceeds the withdrawal limit';

/**
 * `InitiateWithdrawal` rejects with gRPC `FailedPrecondition` and this message when the amount is over
 * what is left of the recipient's withdrawal limit, which can change between the amount step and submit.
 */
export function isWithdrawalLimitExceededError(err: unknown): boolean {
  return (
    err instanceof CreatorWalletsApiError &&
    isRecord(err.body) &&
    err.body.message === WithdrawalLimitExceededMessage
  );
}

const WithdrawalInProgressMessage = 'withdrawal_in_progress';

/**
 * `InitiateWithdrawal` rejects with gRPC `Aborted` (HTTP 409) and the message
 * `withdrawal_in_progress` while another withdrawal from the same wallet holds
 * the wallet's lock. Nothing was started, so the creator can retry shortly.
 */
export function isWithdrawalInProgressError(err: unknown): boolean {
  return (
    err instanceof CreatorWalletsApiError &&
    err.status === 409 &&
    isRecord(err.body) &&
    err.body.message === WithdrawalInProgressMessage
  );
}

export async function wrapError<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (err) {
    if (isResponseError(err)) {
      let body: unknown;
      try {
        body = await err.response.clone().json();
      } catch {
        body = null;
      }
      throw new CreatorWalletsApiError(err.response.status, err.response.statusText, body);
    }
    throw err;
  }
}
