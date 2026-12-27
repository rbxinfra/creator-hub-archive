import type { FC, PropsWithChildren } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStableCallback } from '@rbx/react-utilities';
import { Grid } from '@rbx/ui';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import {
  type AnalyticsRequestEligibility,
  AnalyticsRequestEligibilityContext,
  type AnalyticsRequestTrigger,
} from '../../../context/AnalyticsRequestEligibilityContext';
import {
  AnalyticsVisibilityContext,
  createAnalyticsVisibilityStore,
} from '../../../context/AnalyticsVisibilityContext';
import useDeferredAnalyticsFlag from '../../../hooks/useDeferredAnalyticsFlag';
import logAnalyticsTelemetryEvent, {
  elapsedMilliseconds,
  TelemetryRequestTriggers,
} from '../../../utils/logAnalyticsTelemetryEvent';

export const AnalyticsRequestPreloadMarginPx = 200;
export const AnalyticsRequestPreloadRootMargin = `${AnalyticsRequestPreloadMarginPx}px 0px`;

/** What a boundary wraps, as reported by `analyticsDeferredBoundary`. */
export type DeferredAnalyticsBoundaryComponentType =
  | 'chart'
  | 'tabbedChart'
  | 'table'
  | 'tabbedTable'
  | 'summaryCard'
  | 'other';

const DeferredBoundaryEventType = 'analyticsDeferredBoundary';
const DeferredBoundarySchemaVersion = 1;
// The real viewport, without the preload margin: could a person see this content right now?
const VisibilityRootMargin = '0px';

const isDocumentVisible = (): boolean =>
  typeof document === 'undefined' || document.visibilityState === 'visible';

type DeferredAnalyticsRequestBoundaryProps = PropsWithChildren<{
  componentType?: DeferredAnalyticsBoundaryComponentType;
}>;

const DeferredAnalyticsRequestBoundary: FC<DeferredAnalyticsRequestBoundaryProps> = ({
  children,
  componentType = 'other',
}) => {
  const rolloutFlag = useDeferredAnalyticsFlag();
  // Optional: a host without a logger (a story, a test) still renders; it just sends nothing.
  const unifiedLogger = useOptionalUnifiedLoggerProvider()?.unifiedLogger;
  const boundaryRef = useRef<HTMLDivElement>(null);
  const [activationTrigger, setActivationTrigger] = useState<AnalyticsRequestTrigger | null>(null);
  const [visibility] = useState(() => createAnalyticsVisibilityStore(isDocumentVisible()));
  const mountedAt = useRef<number | undefined>(undefined);
  const activatedAt = useRef<number | undefined>(undefined);
  const isDeferralActive = useRef(false);
  const boundaryEventSent = useRef(false);

  useEffect(() => {
    if (activationTrigger !== null) {
      return undefined;
    }

    if (!rolloutFlag.ready) {
      return undefined;
    }

    if (!rolloutFlag.value) {
      // Keep a flag that never became ready out of the flag-off cohort, so telemetry shows it.
      // oxlint-disable-next-line react/set-state-in-effect -- a disabled rollout must latch eager eligibility before the flag can change.
      setActivationTrigger(rolloutFlag.timedOut === true ? 'flag-timeout' : 'flag-off');
      return undefined;
    }

    isDeferralActive.current = true;
    const boundary = boundaryRef.current;
    if (!boundary || typeof IntersectionObserver === 'undefined') {
      activatedAt.current = performance.now();
      setActivationTrigger('fallback');
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }
        activatedAt.current = performance.now();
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
  }, [activationTrigger, rolloutFlag.ready, rolloutFlag.timedOut, rolloutFlag.value]);

  // Track real-viewport visibility for the boundary's lifetime, in every cohort, so chart-load
  // telemetry can measure how long a person looked at loading content.
  useEffect(() => {
    const boundary = boundaryRef.current;
    if (!boundary || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          visibility.setIntersecting(entry.isIntersecting);
        }
      },
      { root: null, rootMargin: VisibilityRootMargin, threshold: 0 },
    );
    const onVisibilityChange = () => visibility.setDocumentVisible(isDocumentVisible());

    observer.observe(boundary);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [visibility]);

  // In the deferral cohort, report once per mount whether the boundary ever became eligible, so
  // the share of content that never loads (and so sends no chart-load event) is measurable.
  const sendBoundaryEvent = useStableCallback(() => {
    if (boundaryEventSent.current || !isDeferralActive.current || mountedAt.current === undefined) {
      return;
    }
    boundaryEventSent.current = true;
    if (unifiedLogger === undefined) {
      return;
    }
    const endedAt = performance.now();
    const trigger = activationTrigger;
    logAnalyticsTelemetryEvent(unifiedLogger, {
      eventName: DeferredBoundaryEventType,
      parameters:
        trigger === null || activatedAt.current === undefined
          ? {
              schemaVersion: String(DeferredBoundarySchemaVersion),
              outcome: 'neverActivated',
              componentType,
              waitMs: String(elapsedMilliseconds(mountedAt.current, endedAt)),
            }
          : {
              schemaVersion: String(DeferredBoundarySchemaVersion),
              outcome: 'activated',
              requestTrigger: TelemetryRequestTriggers[trigger],
              componentType,
              waitMs: String(elapsedMilliseconds(mountedAt.current, activatedAt.current)),
            },
    });
  });

  useEffect(() => {
    mountedAt.current = performance.now();
    // A full navigation or closed tab doesn't unmount React, so report on pagehide too.
    window.addEventListener('pagehide', sendBoundaryEvent);
    return () => {
      window.removeEventListener('pagehide', sendBoundaryEvent);
      sendBoundaryEvent();
    };
  }, [sendBoundaryEvent]);

  const eligibility = useMemo(
    (): AnalyticsRequestEligibility =>
      activationTrigger === null
        ? { isEligible: false, trigger: null }
        : { isEligible: true, trigger: activationTrigger },
    [activationTrigger],
  );

  return (
    <AnalyticsRequestEligibilityContext.Provider value={eligibility}>
      <AnalyticsVisibilityContext.Provider value={visibility}>
        <Grid item ref={boundaryRef} className='min-width-0 width-full'>
          {children}
        </Grid>
      </AnalyticsVisibilityContext.Provider>
    </AnalyticsRequestEligibilityContext.Provider>
  );
};

export default DeferredAnalyticsRequestBoundary;
