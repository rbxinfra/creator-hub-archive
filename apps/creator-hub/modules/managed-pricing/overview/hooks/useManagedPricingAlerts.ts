import { useCallback, useMemo } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

export type ManagedPricingAlert =
  | 'DetectedHardCodedPrices'
  | 'UnderThresholdToSchedule'
  | 'UnderThresholdToStart';

const DISMISSAL_DURATION_MS = 86_400_000;
const STORAGE_KEY_PREFIX = 'CreatorHub.ManagedPricingOverviewAlertDismissals.v1';

export const getManagedPricingAlertDismissalStorageKey = (universeId: number) =>
  `${STORAGE_KEY_PREFIX}.${universeId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Checks if a dismissal is active. Dismissals use a rolling 24-hour window. Malformed or future timestamps are ignored.
 */
const isActiveDismissal = (dismissedAt: unknown, now: number): dismissedAt is number =>
  typeof dismissedAt === 'number' &&
  Number.isFinite(dismissedAt) &&
  dismissedAt <= now &&
  now - dismissedAt < DISMISSAL_DURATION_MS;

/**
 * Rewrites only active entries to prevent stale or invalid storage data from accumulating.
 */
const getActiveDismissals = (value: unknown, now: number) => {
  const activeDismissals: Record<string, number> = {};
  if (!isRecord(value)) {
    return activeDismissals;
  }

  for (const [alert, dismissedAt] of Object.entries(value)) {
    if (isActiveDismissal(dismissedAt, now)) {
      activeDismissals[alert] = dismissedAt;
    }
  }

  return activeDismissals;
};

/**
 * Owns per-universe alert state for Managed Pricing alerts.
 * Each alert stores its dismissal timestamp in one versioned localStorage record.
 */
export function useManagedPricingAlerts(universeId: number) {
  const storageKey = getManagedPricingAlertDismissalStorageKey(universeId);
  const [storedDismissals, setStoredDismissals] = useLocalStorage<unknown>(storageKey, {});

  const isDismissed = useCallback(
    (alert: ManagedPricingAlert) => {
      if (!isRecord(storedDismissals)) {
        return false;
      }

      return isActiveDismissal(storedDismissals[alert], Date.now());
    },
    [storedDismissals],
  );

  const dismiss = useCallback(
    (alert: ManagedPricingAlert) => {
      const now = Date.now();
      setStoredDismissals((current: unknown) => ({
        ...getActiveDismissals(current, now),
        [alert]: now,
      }));
    },
    [setStoredDismissals],
  );

  return useMemo(
    () => ({
      dismiss,
      isDismissed,
    }),
    [dismiss, isDismissed],
  );
}
