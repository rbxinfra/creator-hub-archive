import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { createIdempotencyKey } from '@rbx/creator-wallets/core';
import { useAuthentication } from '@modules/authentication/providers';
import { ActiveTimeTracker } from '../utils/activeTimeTracker';
import type { LandingAction } from '../utils/onboardingLanding';
import { OnboardingStepOrder, type OnboardingStep } from '../utils/onboardingSteps';
import {
  getWalletEligibility,
  getWalletUtmParameters,
  logWalletError,
  logWalletLandingViewed,
  logWalletOnboardingCompleted,
  logWalletOnboardingDuration,
  logWalletOnboardingOutcomeViewed,
  logWalletOnboardingStarted,
  logWalletOnboardingStepDuration,
  logWalletOnboardingStepViewed,
  type WalletErrorStage,
  type WalletOnboardingSegmentOutcome,
  type WalletOnboardingStartReason,
  type AttemptParameters,
  type WalletStepDirection,
} from '../utils/walletTelemetry';
import { useWalletTelemetry, type WalletTelemetryFn } from './useWalletTelemetry';

export const ONBOARDING_ATTEMPT_STORAGE_PREFIX = 'roblox-wallet:onboarding-attempt:';
/** An attempt picked up again within this window (e.g. after a reload) keeps its ID. */
export const ONBOARDING_ATTEMPT_REUSE_MS = 30 * 60_000;
const IFRAME_FOCUS_POLL_MS = 5_000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'mousemove', 'wheel', 'touchstart'] as const;

type StoredAttempt = { id: string; lastActiveAt: number };

type OnboardingTelemetryView =
  | { type: 'landing' }
  | { type: 'step'; step: OnboardingStep }
  | { type: 'outcome' };

type Segment = {
  attemptId: string;
  tracker: ActiveTimeTracker;
  step: OnboardingStep;
  stepStartedActiveMs: number;
  detach: () => void;
};

type OnboardingTelemetryInput = {
  isLoaded: boolean;
  isError: boolean;
  action: LandingAction;
  eligibility: { eligible?: unknown; ineligible?: unknown } | undefined;
  view: OnboardingTelemetryView;
  outcome: string | null;
};

const readStoredAttempt = (key: string): StoredAttempt | null => {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      'id' in parsed &&
      'lastActiveAt' in parsed &&
      typeof parsed.id === 'string' &&
      typeof parsed.lastActiveAt === 'number'
    ) {
      return { id: parsed.id, lastActiveAt: parsed.lastActiveAt };
    }
  } catch {
    // An unreadable entry is treated as no attempt.
  }
  return null;
};

const getAttemptStorageKey = (userId: number | undefined) =>
  `${ONBOARDING_ATTEMPT_STORAGE_PREFIX}${userId ?? 'anonymous'}`;

const writeStoredAttempt = (key: string, attempt: StoredAttempt | null) => {
  try {
    if (attempt) {
      window.localStorage.setItem(key, JSON.stringify(attempt));
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable (private mode, quota); telemetry continues without reuse.
  }
};

const getDirection = (previous: OnboardingStep, next: OnboardingStep): WalletStepDirection => {
  const delta = OnboardingStepOrder.indexOf(next) - OnboardingStepOrder.indexOf(previous);
  if (delta === 1) {
    return 'next';
  }
  return delta < 0 ? 'previous' : 'redirect';
};

const attachActivityListeners = (tracker: ActiveTimeTracker) => {
  const markActivity = () => tracker.markActivity();
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      tracker.markHidden();
    } else {
      tracker.markVisible();
    }
  };
  // Input inside the KYC iframe doesn't reach this window, so a focused iframe counts as activity.
  const iframePoll = window.setInterval(() => {
    if (
      document.visibilityState === 'visible' &&
      document.activeElement instanceof HTMLIFrameElement
    ) {
      tracker.markActivity();
    }
  }, IFRAME_FOCUS_POLL_MS);
  ACTIVITY_EVENTS.forEach((type) => window.addEventListener(type, markActivity, { passive: true }));
  window.addEventListener('scroll', markActivity, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    window.clearInterval(iframePoll);
    ACTIVITY_EVENTS.forEach((type) => window.removeEventListener(type, markActivity));
    window.removeEventListener('scroll', markActivity, { capture: true });
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
};

/**
 * Logs a wallet event with the creator's in-progress onboarding attempt, if one is stored, so
 * events outside the funnel (landing engagement, blockers, KYC) group with that attempt.
 */
export const useOnboardingAttemptTelemetry = () => {
  const track = useWalletTelemetry();
  const { user } = useAuthentication();
  const storageKey = getAttemptStorageKey(user?.id);
  return useCallback(
    <P>(log: WalletTelemetryFn<P & AttemptParameters>, parameters: P) => {
      const stored = readStoredAttempt(storageKey);
      const isActive =
        stored !== null && Date.now() - stored.lastActiveAt < ONBOARDING_ATTEMPT_REUSE_MS;
      track(log, { ...parameters, attemptId: isActive ? stored.id : undefined });
    },
    [storageKey, track],
  );
};

/**
 * Wallet onboarding funnel telemetry: landing, attempt start, step views and active time per
 * step, and one duration event per visit to the flow. Duration counts only engaged time
 * (`active_ms`) alongside elapsed time (`wall_ms`).
 */
export const useOnboardingTelemetry = ({
  isLoaded,
  isError,
  action,
  eligibility,
  view,
  outcome,
}: OnboardingTelemetryInput) => {
  const track = useWalletTelemetry();
  const { user } = useAuthentication();
  const storageKey = getAttemptStorageKey(user?.id);
  const attemptIdRef = useRef<string | null>(null);
  const completedAttemptIdRef = useRef<string | null>(null);
  const segmentRef = useRef<Segment | null>(null);
  const previousViewRef = useRef<OnboardingTelemetryView>(view);
  const pendingOutcomeRef = useRef<WalletOnboardingSegmentOutcome | null>(null);
  const pendingRedirectRef = useRef(false);
  const landingLoggedRef = useRef(false);
  const lastOutcomeRef = useRef<string | null>(null);

  const touchAttempt = useCallback(() => {
    if (attemptIdRef.current) {
      writeStoredAttempt(storageKey, { id: attemptIdRef.current, lastActiveAt: Date.now() });
    }
  }, [storageKey]);

  const beginAttempt = useCallback(
    (startReason: WalletOnboardingStartReason, { forceNew = false } = {}) => {
      const stored = readStoredAttempt(storageKey);
      if (!forceNew && stored && Date.now() - stored.lastActiveAt < ONBOARDING_ATTEMPT_REUSE_MS) {
        attemptIdRef.current = stored.id;
        touchAttempt();
        return;
      }
      const attemptId = createIdempotencyKey();
      attemptIdRef.current = attemptId;
      touchAttempt();
      track(logWalletOnboardingStarted, {
        attemptId,
        previousAttemptId: stored?.id,
        startReason,
      });
    },
    [storageKey, touchAttempt, track],
  );

  const startSegment = useCallback((step: OnboardingStep): Segment => {
    const tracker = new ActiveTimeTracker(
      Date.now,
      undefined,
      document.visibilityState !== 'hidden',
    );
    const segment: Segment = {
      attemptId: attemptIdRef.current ?? '',
      tracker,
      step,
      stepStartedActiveMs: 0,
      detach: attachActivityListeners(tracker),
    };
    segmentRef.current = segment;
    return segment;
  }, []);

  const completeAttempt = useCallback(
    (attemptId: string) => {
      track(logWalletOnboardingCompleted, { attemptId });
      writeStoredAttempt(storageKey, null);
      completedAttemptIdRef.current = attemptId;
      attemptIdRef.current = null;
    },
    [storageKey, track],
  );

  const endSegment = useCallback(
    (segmentOutcome: WalletOnboardingSegmentOutcome) => {
      const segment = segmentRef.current;
      if (!segment) {
        // Completion still counts when the visit's timing was already closed, e.g. by a
        // pagehide before a back/forward cache restore.
        if (segmentOutcome === 'completed' && attemptIdRef.current) {
          completeAttempt(attemptIdRef.current);
        }
        return;
      }
      segmentRef.current = null;
      segment.detach();
      const activeMs = segment.tracker.getActiveMs();
      track(logWalletOnboardingStepDuration, {
        attemptId: segment.attemptId,
        step: segment.step,
        activeMs: activeMs - segment.stepStartedActiveMs,
      });
      track(logWalletOnboardingDuration, {
        attemptId: segment.attemptId,
        outcome: segmentOutcome,
        lastStep: segment.step,
        activeMs,
        wallMs: segment.tracker.getWallMs(),
      });
      if (segmentOutcome === 'completed') {
        completeAttempt(segment.attemptId);
      } else {
        touchAttempt();
      }
    },
    [completeAttempt, touchAttempt, track],
  );

  useEffect(() => {
    if (isLoaded && !landingLoggedRef.current) {
      landingLoggedRef.current = true;
      const ineligible = eligibility?.ineligible;
      track(logWalletLandingViewed, {
        landingAction: action,
        eligibility: getWalletEligibility(eligibility),
        ineligibilityReason: typeof ineligible === 'string' ? ineligible : undefined,
        utm: getWalletUtmParameters(window.location.search),
      });
    }
  }, [action, eligibility, isLoaded, track]);

  useEffect(() => {
    if (isError) {
      track(logWalletError, { stage: 'onboarding_state_load' });
    }
  }, [isError, track]);

  useEffect(() => {
    if (outcome !== null && outcome !== lastOutcomeRef.current) {
      // The outcome can change after completion once the status refetch lands (e.g. submitted
      // to requestedForInformation), so fall back to the attempt that just completed.
      track(logWalletOnboardingOutcomeViewed, {
        outcome,
        attemptId: attemptIdRef.current ?? completedAttemptIdRef.current ?? undefined,
      });
    }
    lastOutcomeRef.current = outcome;
  }, [outcome, track]);

  useEffect(() => {
    const previous = previousViewRef.current;
    previousViewRef.current = view;
    if (view.type !== 'step') {
      if (previous.type === 'step') {
        endSegment(pendingOutcomeRef.current ?? 'exited');
      }
      pendingOutcomeRef.current = null;
      return;
    }
    if (!attemptIdRef.current) {
      beginAttempt('resume');
    }
    const attemptId = attemptIdRef.current ?? '';
    let direction: WalletStepDirection = 'initial';
    const segment = segmentRef.current;
    if (!segment) {
      startSegment(view.step);
    } else if (segment.step !== view.step) {
      const activeMs = segment.tracker.getActiveMs();
      track(logWalletOnboardingStepDuration, {
        attemptId,
        step: segment.step,
        activeMs: activeMs - segment.stepStartedActiveMs,
      });
      direction = pendingRedirectRef.current ? 'redirect' : getDirection(segment.step, view.step);
      segment.step = view.step;
      segment.stepStartedActiveMs = activeMs;
    } else {
      return;
    }
    pendingRedirectRef.current = false;
    touchAttempt();
    track(logWalletOnboardingStepViewed, { attemptId, step: view.step, direction });
  }, [beginAttempt, endSegment, startSegment, touchAttempt, track, view]);

  const endSegmentRef = useRef(endSegment);
  const startSegmentRef = useRef(startSegment);
  useLayoutEffect(() => {
    endSegmentRef.current = endSegment;
    startSegmentRef.current = startSegment;
  }, [endSegment, startSegment]);
  useEffect(() => {
    const onPageHide = () => endSegmentRef.current('exited');
    // A back/forward cache restore resumes the same step as a new visit.
    const onPageShow = (event: PageTransitionEvent) => {
      const current = previousViewRef.current;
      if (event.persisted && current.type === 'step' && !segmentRef.current) {
        startSegmentRef.current(current.step);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      endSegmentRef.current('exited');
    };
  }, []);

  return {
    beginAttempt,
    /** Sets how the visit to the flow ends, ahead of the view change that ends it. */
    markSegmentOutcome: useCallback((segmentOutcome: WalletOnboardingSegmentOutcome) => {
      pendingOutcomeRef.current = segmentOutcome;
    }, []),
    /** Marks the next step change as sent by the server rather than chosen by the creator. */
    markRedirect: useCallback(() => {
      pendingRedirectRef.current = true;
    }, []),
    logError: useCallback(
      (stage: WalletErrorStage) =>
        track(logWalletError, { stage, attemptId: attemptIdRef.current ?? undefined }),
      [track],
    ),
  };
};
