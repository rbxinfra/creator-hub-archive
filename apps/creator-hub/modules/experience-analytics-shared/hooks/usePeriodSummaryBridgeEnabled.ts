import { useFlag } from '@rbx/flags';
import { isPeriodSummaryBridgeEnabled as isPeriodSummaryBridgeEnabledFlag } from '@generated/flags/creatorAnalytics';

/**
 * Rollout gate for the DSA-6169 period-summary bridge on RAQI v2 chart
 * summaries and metric summary cards. When disabled, summaries retain the
 * client-side mean of daily values. When enabled, eligible summaries prefer
 * the backend-computed `periodSummary { value, method }` from a companion
 * `None` request.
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
