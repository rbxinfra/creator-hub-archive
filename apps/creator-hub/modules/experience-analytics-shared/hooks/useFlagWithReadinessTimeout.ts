import { useEffect, useState } from 'react';
import { useFlag, type TFlag } from '@rbx/flags';

type FlagState =
  | { ready: true; value: boolean; timedOut?: false }
  | { ready: true; value: false; timedOut: true }
  | { ready: false; value: null; timedOut?: false };

const timedOutFlag = { ready: true, value: false, timedOut: true } as const;

export default function useFlagWithReadinessTimeout(
  flag: TFlag<boolean>,
  timeoutMs: number,
): FlagState {
  const result = useFlag(flag);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (result.ready || timedOut) {
      return undefined;
    }
    const timer = window.setTimeout(() => setTimedOut(true), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [result.ready, timedOut, timeoutMs]);

  // Don't switch a mounted page on a late response or count a timeout as a flag-off cohort.
  return timedOut ? timedOutFlag : result;
}
