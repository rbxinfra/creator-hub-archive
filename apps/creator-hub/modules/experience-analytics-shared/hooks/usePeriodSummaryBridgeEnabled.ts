import { useFlag } from '@rbx/flags';
import { isPeriodSummaryBridgeEnabled as isPeriodSummaryBridgeEnabledFlag } from '@generated/flags/creatorAnalytics';

/**
 * Rollout gate for the DSA-6169 period-summary bridge on RAQI v2 summary cards.
 * When disabled (default until rollout), summary cards retain the existing
 * client-side mean of daily values and do not issue the companion `None`
 * request. When enabled, opted-in cards issue the companion request and prefer
 * the backend-computed `periodSummary { value, method }`.
 *
 * Returns whether the flag is ready separately so callers can avoid issuing a
 * base request before contextual flag evaluation completes.
 */
const usePeriodSummaryBridgeEnabled = (universeId?: number) => {
  const { ready, value: isPeriodSummaryBridgeEnabled } = useFlag(isPeriodSummaryBridgeEnabledFlag, {
    universeId: universeId ?? 0,
  });

  return {
    isReady: universeId === undefined || ready,
    isEnabled: universeId !== undefined && ready && isPeriodSummaryBridgeEnabled,
  };
};

export default usePeriodSummaryBridgeEnabled;
