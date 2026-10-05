import { useCallback, useEffect, useState } from 'react';
import type { CreatorEligibilityEnum } from '@rbx/client-core-content-api/v1';
import { useCreatorEligibility } from '@modules/publishing-permissions/hooks/useCreatorEligibility';

// Matches the publishing flow's facial age estimation polling.
export const CreatorEligibilityPollingIntervalMs = 5_000;
export const CreatorEligibilityPollingTimeoutMs = 30 * 60_000;

/**
 * Loads the signed-in creator's eligibility and, once `startPolling` is called, refetches it until
 * it includes the awaited eligibility or polling times out. Polling rides on the eligibility
 * query's own interval, so repeated calls never start a second poller.
 *
 * `onVerified` runs once the awaited eligibility arrives, so keep it stable. While `isPaused`, no
 * polls run, but the timeout keeps counting so pausing doesn't extend polling.
 */
export const useCreatorEligibilityPolling = (
  onVerified: VoidFunction,
  { isPaused = false }: { isPaused?: boolean } = {},
) => {
  const [awaitedEligibility, setAwaitedEligibility] = useState<CreatorEligibilityEnum | null>(null);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const eligibilityQuery = useCreatorEligibility({
    refetchInterval:
      awaitedEligibility === null || isTimedOut || isPaused
        ? false
        : (query) =>
            query.state.data?.creatorEligibility?.includes(awaitedEligibility)
              ? false
              : CreatorEligibilityPollingIntervalMs,
  });
  const isVerified =
    awaitedEligibility !== null &&
    (eligibilityQuery.data?.creatorEligibility ?? []).includes(awaitedEligibility);
  const isPolling = awaitedEligibility !== null && !isVerified && !isTimedOut;

  useEffect(() => {
    if (isVerified) {
      onVerified();
    }
  }, [isVerified, onVerified]);

  useEffect(() => {
    if (!isPolling) {
      return undefined;
    }
    const timeout = setTimeout(() => setIsTimedOut(true), CreatorEligibilityPollingTimeoutMs);
    return () => clearTimeout(timeout);
  }, [isPolling]);

  const startPolling = useCallback((eligibility: CreatorEligibilityEnum) => {
    setAwaitedEligibility(eligibility);
    setIsTimedOut(false);
  }, []);

  return { eligibilityQuery, startPolling };
};
