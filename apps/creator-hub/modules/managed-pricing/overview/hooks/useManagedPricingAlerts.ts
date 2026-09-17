import { useCallback, useMemo } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import { ALERT_DISMISSAL_DURATION_DAYS, MILLISECONDS_PER_DAY } from '../constants';
import type { ManagedPricingAlert } from '../types';

type ManagedPricingAlertKey = `${ManagedPricingAlert}${string}`;

type DismissOptions = {
  permanent?: boolean;
};

const DISMISSAL_DURATION_MS = ALERT_DISMISSAL_DURATION_DAYS * MILLISECONDS_PER_DAY;
const PERMANENT_DISMISSAL = true;

const STORAGE_KEY_PREFIX = 'ManagedPricingOverview.AlertDismissals.v1';

export const getManagedPricingAlertDismissalStorageKey = (universeId: number) =>
  `${STORAGE_KEY_PREFIX}.${universeId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Checks if a dismissal is active. Dismissals use a rolling three-day window. Malformed or future timestamps are ignored.
 */
const isActiveDismissal = (dismissedAt: unknown, now: number): dismissedAt is number =>
  typeof dismissedAt === 'number' &&
  Number.isFinite(dismissedAt) &&
  dismissedAt <= now &&
  now - dismissedAt < DISMISSAL_DURATION_MS;

/**
 * Retains active temporary dismissals and permanent event dismissals.
 */
const getRetainedDismissals = (value: unknown, now: number) => {
  const retainedDismissals: Record<string, number | true> = {};
  if (!isRecord(value)) {
    return retainedDismissals;
  }

  for (const [alert, dismissedAt] of Object.entries(value)) {
    if (dismissedAt === PERMANENT_DISMISSAL || isActiveDismissal(dismissedAt, now)) {
      retainedDismissals[alert] = dismissedAt;
    }
  }

  return retainedDismissals;
};

/**
 * Owns per-universe alert state for Managed Pricing alerts.
 * Each key stores a temporary timestamp or permanent marker in one versioned localStorage record.
 */
export function useManagedPricingAlerts(universeId: number) {
  const storageKey = getManagedPricingAlertDismissalStorageKey(universeId);
  const [storedDismissals, setStoredDismissals] = useLocalStorage<unknown>(storageKey, {});

  const isDismissed = useCallback(
    (alertKey: ManagedPricingAlertKey) => {
      if (!isRecord(storedDismissals)) {
        return false;
      }

      const dismissal = storedDismissals[alertKey];
      return dismissal === PERMANENT_DISMISSAL || isActiveDismissal(dismissal, Date.now());
    },
    [storedDismissals],
  );

  const dismiss = useCallback(
    (alertKey: ManagedPricingAlertKey, { permanent = false }: DismissOptions = {}) => {
      const now = Date.now();
      setStoredDismissals((current: unknown) => ({
        ...getRetainedDismissals(current, now),
        [alertKey]: permanent ? PERMANENT_DISMISSAL : now,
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
