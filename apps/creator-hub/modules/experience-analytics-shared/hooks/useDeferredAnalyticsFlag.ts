import { useEffect, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { deferAnalyticsDataUntilVisible } from '@generated/flags/creatorAnalytics';

export const AnalyticsDeferFlagReadinessTimeoutMs = 5_000;

type DeferredAnalyticsFlagState = { ready: true; value: boolean } | { ready: false; value: null };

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

  if (didTimeOut) {
    return { ready: true, value: false };
  }
  return rolloutFlag;
};

export default useDeferredAnalyticsFlag;
