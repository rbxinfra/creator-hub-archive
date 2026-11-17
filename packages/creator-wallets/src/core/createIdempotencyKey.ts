/**
 * Creates opaque idempotency keys for any Creator Wallets mutation that
 * needs safe retries.
 *
 * `crypto.randomUUID` is unavailable on insecure origins and on the older
 * browsers still in the support matrix of one of the host apps, so fall
 * back to `getRandomValues`. Both paths are cryptographically random; only
 * the formatting differs.
 */
export function createIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
