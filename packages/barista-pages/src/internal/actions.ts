import type { RetryCapability } from '../shared';
import { NoRecovery } from './requestRuntime';

/** Expose a retry capability without returning observer results or transport errors. */
export function createRecovery(
  canRetry: boolean,
  isRetrying: boolean,
  action?: () => Promise<unknown>,
): RetryCapability {
  return canRetry && action
    ? {
        canRetry: true,
        isRetrying,
        async retry() {
          try {
            await action();
          } catch {
            /* Errors remain in observer outcomes. */
          }
        },
      }
    : NoRecovery;
}
