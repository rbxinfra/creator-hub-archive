import { useEffect, useSyncExternalStore } from 'react';
import type { TPageSettledOutcome } from '../eventLogger/PageSettledTracker';
import { useUnifiedLoggerProvider } from './UnifiedLoggerProvider';

const getServerSnapshot = () => null;

// Leave outcome undefined while initial data or page state is still pending.
export const usePageSettled = (outcome: TPageSettledOutcome | undefined) => {
  const { unifiedLogger, pageContext } = useUnifiedLoggerProvider();
  const { path, url, isReady } = pageContext;
  const tracker = unifiedLogger.pageSettledTracker;
  const navigation = useSyncExternalStore(
    tracker.subscribe,
    tracker.getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (
      !navigation ||
      navigation.isNavigating ||
      !isReady ||
      !path ||
      !url ||
      !outcome ||
      navigation.url.split(/[?#]/)[0] !== url.split(/[?#]/)[0]
    ) {
      return undefined;
    }

    const page = new URL(path, window.location.origin).pathname;

    // Two frames give committed content a paint opportunity before recording readiness.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        unifiedLogger.logPageSettledEvent({ navigationId: navigation.id, page, outcome });
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [navigation, isReady, url, path, outcome, unifiedLogger]);
};
