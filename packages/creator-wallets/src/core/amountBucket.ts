/** Coarse USD ranges, so telemetry can segment by size without logging exact amounts. */
export type WalletAmountBucket = 'lt_50' | '50_250' | '250_1k' | '1k_plus';

/** Lower bounds, in USD, of the `50_250`, `250_1k` and `1k_plus` buckets. */
const SMALL_BUCKET_MAX_USD = 50;
const MEDIUM_BUCKET_MAX_USD = 250;
const LARGE_BUCKET_MAX_USD = 1000;

export function getWalletAmountBucket(amountUsd: number): WalletAmountBucket {
  if (amountUsd < SMALL_BUCKET_MAX_USD) {
    return 'lt_50';
  }
  if (amountUsd < MEDIUM_BUCKET_MAX_USD) {
    return '50_250';
  }
  return amountUsd < LARGE_BUCKET_MAX_USD ? '250_1k' : '1k_plus';
}
