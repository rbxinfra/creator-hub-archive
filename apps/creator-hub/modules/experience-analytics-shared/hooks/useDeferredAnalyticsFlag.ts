import { useEffect, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { deferAnalyticsDataUntilVisible } from '@generated/flags/creatorAnalytics';

export const AnalyticsDeferFlagReadinessTimeoutMs = 5_000;

type DeferredAnalyticsFlagState =
  | { ready: true; value: boolean; timedOut?: false }
  | { ready: true; value: false; timedOut: true }
  | { ready: false; value: null; timedOut?: false };

const TimedOutDeferredAnalyticsFlag: DeferredAnalyticsFlagState = {
  ready: true,
  value: false,
  timedOut: true,
};

const useDeferredAnalyticsFlag = (): DeferredAnalyticsFlagState => {
  const rolloutFlag = useFlag(deferAnalyticsDataUntilVisible);
  const [didTimeOut, setDidTimeOut] = useState(false);

  useEffect(() => {
    if (rolloutFlag.ready || didTimeOut) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setDidTimeOut(true);
    }, AnalyticsDeferFlagReadinessTimeoutMs);
    return () => window.clearTimeout(timeoutId);
  }, [didTimeOut, rolloutFlag.ready]);

  // Fail open, but say so: callers that report a rollout cohort must not count this as flag-off.
  if (didTimeOut) {
    return TimedOutDeferredAnalyticsFlag;
  }
  return rolloutFlag;
};

export default useDeferredAnalyticsFlag;
