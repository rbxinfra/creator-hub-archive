import type { FC, PropsWithChildren } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Grid } from '@rbx/ui';
import {
  AnalyticsRequestEligibilityContext,
  type AnalyticsRequestTrigger,
} from '../../../context/AnalyticsRequestEligibilityContext';
import useDeferredAnalyticsFlag from '../../../hooks/useDeferredAnalyticsFlag';

export const AnalyticsRequestPreloadMarginPx = 200;
export const AnalyticsRequestPreloadRootMargin = `${AnalyticsRequestPreloadMarginPx}px 0px`;

const DeferredAnalyticsRequestBoundary: FC<PropsWithChildren> = ({ children }) => {
  const rolloutFlag = useDeferredAnalyticsFlag();
  const boundaryRef = useRef<HTMLDivElement>(null);
  const [activationTrigger, setActivationTrigger] = useState<AnalyticsRequestTrigger | null>(null);

  useEffect(() => {
    if (activationTrigger !== null) {
      return undefined;
    }

    if (!rolloutFlag.ready) {
      return undefined;
    }

    if (!rolloutFlag.value) {
      // oxlint-disable-next-line react/set-state-in-effect -- a disabled rollout must latch eager eligibility before the flag can change.
      setActivationTrigger('eager');
      return undefined;
    }

    const boundary = boundaryRef.current;
    if (!boundary || typeof IntersectionObserver === 'undefined') {
      setActivationTrigger('fallback');
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }
        setActivationTrigger('viewport');
        observer.disconnect();
      },
      {
        root: null,
        rootMargin: AnalyticsRequestPreloadRootMargin,
        threshold: 0,
      },
    );

    observer.observe(boundary);
    return () => observer.disconnect();
  }, [activationTrigger, rolloutFlag.ready, rolloutFlag.value]);

  const eligibility = useMemo(
    () => ({
      isEligible: activationTrigger !== null,
      trigger: activationTrigger,
    }),
    [activationTrigger],
  );

  return (
    <AnalyticsRequestEligibilityContext.Provider value={eligibility}>
      <Grid item ref={boundaryRef} className='min-width-0 width-full'>
        {children}
      </Grid>
    </AnalyticsRequestEligibilityContext.Provider>
  );
};

export default DeferredAnalyticsRequestBoundary;
