'use memo';

import { useEffect, useRef } from 'react';
import { useRailContext } from '@rbx/creator-hub-navigation';

/**
 * While `enabled` is true, force the Hub-wide primary navigation rail closed
 * — the same effect as the user clicking the menu button in the breadcrumb
 * header. The rail's prior open state is snapshotted on entry and restored
 * when the hook unmounts (or `enabled` flips back to false), so leaving the
 * page returns the user's chrome to exactly how they left it.
 *
 * Used by Explore Mode when entering from a chart, benchmark card, or
 * insights tile so the chart gets the full canvas.
 *
 * Implementation note:
 *   - The entry/cleanup effect depends only on `enabled`, so it snapshots the
 *     user's pre-Explore state exactly once and restores that same state on
 *     exit. A separate effect re-closes a rail another owner reopens while
 *     Explore remains active.
 */
const useCollapsedPrimaryRail = (enabled: boolean): void => {
  const railContext = useRailContext();
  const railContextRef = useRef(railContext);

  // Keep the event-like cleanup path pointed at the latest committed context
  // without mutating a ref during render.
  useEffect(() => {
    railContextRef.current = railContext;
  }, [railContext]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const railOpenBefore = railContextRef.current.primaryRailOpen;
    return () => {
      railContextRef.current.setPrimaryRailOpen(railOpenBefore);
    };
  }, [enabled]);

  useEffect(() => {
    if (enabled && railContext.primaryRailOpen) {
      railContext.setPrimaryRailOpen(false);
    }
  }, [enabled, railContext]);
};

export default useCollapsedPrimaryRail;
