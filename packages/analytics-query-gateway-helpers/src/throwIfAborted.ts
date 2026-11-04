const abortError = () => new DOMException('The operation was aborted.', 'AbortError');

/**
 * Reason to reject with when `signal` is aborted.
 *
 * Safari before 16 and older Android WebViews omit `AbortSignal.throwIfAborted`
 * and `AbortSignal.reason`. A direct `throwIfAborted()` call throws `TypeError`
 * on every request, so analytics never reaches the gateway.
 */
export const abortReason = (signal: AbortSignal): unknown => {
  if (signal.reason !== undefined) {
    return signal.reason;
  }
  return abortError();
};

/** Reject when `signal` is already aborted. A missing signal is not an abort. */
export const throwIfAborted = (signal?: AbortSignal): void => {
  if (!signal?.aborted) {
    return;
  }
  throw abortReason(signal);
};
