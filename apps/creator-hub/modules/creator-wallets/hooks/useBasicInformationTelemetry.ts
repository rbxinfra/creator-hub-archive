import { type RefObject, useEffect, useRef } from 'react';
import { focusManager } from '@tanstack/react-query';
import type { ListItemVerifyStatus } from '../components/ListItemVerify';
import {
  logWalletBasicInformationRequirementCompleted,
  logWalletBlockerViewed,
  type WalletBasicInformationRequirement,
  type WalletBlockerReason,
} from '../utils/walletTelemetry';
import { useOnboardingAttemptTelemetry } from './useOnboardingTelemetry';

type TrackAttempt = ReturnType<typeof useOnboardingAttemptTelemetry>;

interface BasicInformationTelemetryInput {
  /** The requirement rows are on screen: requirements loaded, nothing failed, and no denial screen. */
  isShown: boolean;
  isScreeningBlocked: boolean;
  birthdateRowStatus: ListItemVerifyStatus;
  isEmailVerified: boolean;
}

/** Logs `blocker_viewed` once each time `isBlocked` turns true. */
const useBlockerViewed = (
  trackAttempt: TrackAttempt,
  reason: WalletBlockerReason,
  isBlocked: boolean,
) => {
  const wasBlockedRef = useRef(false);
  useEffect(() => {
    if (isBlocked && !wasBlockedRef.current) {
      trackAttempt(logWalletBlockerViewed, { reason });
    }
    wasBlockedRef.current = isBlocked;
  }, [isBlocked, reason, trackAttempt]);
};

/**
 * Logs a requirement that was shown incomplete once it is complete, and whether the tab regained focus in
 * between, which is when the step rechecks the requirements after the creator fixes them on roblox.com.
 */
const useRequirementCompleted = (
  trackAttempt: TrackAttempt,
  requirement: WalletBasicInformationRequirement,
  isShown: boolean,
  isComplete: boolean,
  focusCountRef: RefObject<number>,
) => {
  // The focus count when the requirement was first shown incomplete, or null while it has not been.
  const incompleteAtFocusRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isShown) {
      return;
    }
    if (!isComplete) {
      incompleteAtFocusRef.current ??= focusCountRef.current;
      return;
    }
    if (incompleteAtFocusRef.current !== null) {
      trackAttempt(logWalletBasicInformationRequirementCompleted, {
        stage: requirement,
        action:
          focusCountRef.current > incompleteAtFocusRef.current
            ? 'after_refocus'
            : 'without_refocus',
      });
      incompleteAtFocusRef.current = null;
    }
  }, [focusCountRef, isComplete, isShown, requirement, trackAttempt]);
};

/** Blocker and requirement telemetry for the Basic information step. */
export const useBasicInformationTelemetry = ({
  isShown,
  isScreeningBlocked,
  birthdateRowStatus,
  isEmailVerified,
}: BasicInformationTelemetryInput) => {
  const trackAttempt = useOnboardingAttemptTelemetry();
  // Counts the times the tab regained focus, the same signal that refetches the requirements.
  const focusCountRef = useRef(0);
  useEffect(
    () =>
      focusManager.subscribe((isFocused) => {
        if (isFocused) {
          focusCountRef.current += 1;
        }
      }),
    [],
  );
  useBlockerViewed(trackAttempt, 'birthdate_ineligible', birthdateRowStatus === 'error');
  useBlockerViewed(trackAttempt, 'sanctions_screening_blocked', isScreeningBlocked);
  useBlockerViewed(
    trackAttempt,
    'birthdate_missing',
    isShown && birthdateRowStatus === 'incomplete',
  );
  useBlockerViewed(trackAttempt, 'email_unverified', isShown && !isEmailVerified);
  useRequirementCompleted(
    trackAttempt,
    'birthdate',
    isShown,
    birthdateRowStatus === 'complete',
    focusCountRef,
  );
  useRequirementCompleted(trackAttempt, 'email', isShown, isEmailVerified, focusCountRef);
};
