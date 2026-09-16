import { ResponseError } from '@rbx/clients-core';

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
