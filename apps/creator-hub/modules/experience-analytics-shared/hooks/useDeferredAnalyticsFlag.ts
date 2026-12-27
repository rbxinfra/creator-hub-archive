import { deferAnalyticsDataUntilVisible } from '@generated/flags/creatorAnalytics';
import useFlagWithReadinessTimeout from './useFlagWithReadinessTimeout';

export const AnalyticsDeferFlagReadinessTimeoutMs = 5_000;

export default function useDeferredAnalyticsFlag() {
  return useFlagWithReadinessTimeout(
    deferAnalyticsDataUntilVisible,
    AnalyticsDeferFlagReadinessTimeoutMs,
  );
}
