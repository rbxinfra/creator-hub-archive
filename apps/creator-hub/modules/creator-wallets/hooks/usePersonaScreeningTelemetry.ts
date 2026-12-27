import { useLayoutEffect, useMemo, useRef } from 'react';
import type { CreatorWalletSanctionsScreeningStatus } from '@rbx/creator-wallets/core';
import { getPersonaFailureReason, getPersonaScreeningOutcome } from '../utils/personaTelemetry';
import {
  logWalletPersonaCancelled,
  logWalletPersonaCompleted,
  logWalletPersonaError,
  logWalletPersonaOpenAttempted,
  logWalletPersonaOpened,
  logWalletPersonaOpenFailed,
  logWalletPersonaRetryClick,
  logWalletPersonaScreeningStarted,
  logWalletPersonaScreeningStatus,
  type WalletPersonaEntryPoint,
  type WalletPersonaFailureReason,
  type WalletPersonaOpenFailureStage,
  type WalletPersonaScreeningOutcome,
} from '../utils/walletTelemetry';
import { useOnboardingAttemptTelemetry } from './useOnboardingTelemetry';
import type { PersonaInquiryFailure } from './usePersonaInquiry';

/**
 * - `opening`: a try started and Persona is not usable yet, so it ends in `persona_opened` or `persona_open_failed`.
 * - `open`: Persona is ready, so it ends in `persona_completed`, `persona_cancelled` or `persona_error`.
 * - `closed`: the try already logged how it ended.
 */
type TryState = 'none' | 'opening' | 'open' | 'closed';

type Tries = {
  count: number;
  state: TryState;
  /** How far the try got before Persona loads, so a timeout is reported where it stalled. */
  stage: WalletPersonaOpenFailureStage;
  startedAt: number;
  readyAt: number;
};

const initialTries = (): Tries => ({
  count: 0,
  state: 'none',
  stage: 'start_screening',
  startedAt: 0,
  readyAt: 0,
});

export interface PersonaScreeningTelemetry {
  /** A try to open Persona began, from Add, Continue or Try again, at the given stage. */
  startTry: (stage: WalletPersonaOpenFailureStage) => void;
  /** The try moved on to the given stage, for example once the screening can launch Persona. */
  reachedStage: (stage: WalletPersonaOpenFailureStage) => void;
  /** The try had to ask the backend to start screening first. */
  screeningStarted: () => void;
  openFailed: (stage: WalletPersonaOpenFailureStage, reason: WalletPersonaFailureReason) => void;
  /** The try ran out of time at the stage it last reached. */
  timedOut: () => void;
  /** The try ended without Persona or a failure, for example because the screening moved on. */
  abandonTry: () => void;
  opened: () => void;
  completed: () => void;
  cancelled: () => void;
  /** Persona failed to load or reported an error, before or after it became ready. */
  personaFailed: (failure: PersonaInquiryFailure) => void;
  retryClicked: () => void;
  /**
   * The screening failed to load, so the creator sees Try again. Fails a Try again that was reloading it, or counts as
   * a failed try of its own when no try is in progress, without `load_ms`. `errorCount` identifies the failure, so a flow that remounts
   * during the visit does not report the same one twice.
   */
  screeningLoadFailed: (error: unknown, errorCount: number) => void;
  /** The screening loaded, which ends a Try again that only reloaded it; the creator still has to open Persona. */
  screeningLoaded: () => void;
  screeningStatusChanged: (status: CreatorWalletSanctionsScreeningStatus | undefined) => void;
}

type Statuses = {
  hasRead: boolean;
  logged: Set<WalletPersonaScreeningOutcome>;
  reportedErrorCount: number;
};

const initialStatuses = (): Statuses => ({
  hasRead: false,
  logged: new Set(),
  reportedErrorCount: 0,
});

/**
 * Per-try Persona telemetry for one visit to a sanctions screening flow. Tries are counted from 1 and reset when the
 * component that calls this unmounts or the entry point changes, so call it where the visit lives. Each try logs how it
 * ended once, however often the flow re-renders.
 */
export const usePersonaScreeningTelemetry = (
  entryPoint: WalletPersonaEntryPoint,
): PersonaScreeningTelemetry => {
  const trackAttempt = useOnboardingAttemptTelemetry();
  const entryPointRef = useRef(entryPoint);
  const triesRef = useRef<Tries>(initialTries());
  const statusesRef = useRef<Statuses>(initialStatuses());
  useLayoutEffect(() => {
    if (entryPointRef.current !== entryPoint) {
      entryPointRef.current = entryPoint;
      triesRef.current = initialTries();
      statusesRef.current = initialStatuses();
    }
  }, [entryPoint]);

  return useMemo(() => {
    const tryParameters = () => ({
      entryPoint: entryPointRef.current,
      tryNumber: triesRef.current.count,
    });
    const tryAction = () => (triesRef.current.count > 1 ? 'retry' : 'first_try');
    const openFailed = (
      stage: WalletPersonaOpenFailureStage,
      reason: WalletPersonaFailureReason,
    ) => {
      const tries = triesRef.current;
      if (tries.state !== 'opening') {
        return;
      }
      tries.state = 'closed';
      trackAttempt(logWalletPersonaOpenFailed, {
        ...tryParameters(),
        stage,
        reason,
        loadMs: Date.now() - tries.startedAt,
      });
    };
    const getActiveMs = () => {
      const tries = triesRef.current;
      return tries.state === 'open' ? Date.now() - tries.readyAt : 0;
    };

    return {
      startTry: (stage: WalletPersonaOpenFailureStage) => {
        const tries = triesRef.current;
        tries.count += 1;
        tries.state = 'opening';
        tries.stage = stage;
        tries.startedAt = Date.now();
        trackAttempt(logWalletPersonaOpenAttempted, { ...tryParameters(), action: tryAction() });
      },
      reachedStage: (stage: WalletPersonaOpenFailureStage) => {
        if (triesRef.current.state === 'opening') {
          triesRef.current.stage = stage;
        }
      },
      timedOut: () => openFailed(triesRef.current.stage, 'timeout'),
      screeningStarted: () => {
        trackAttempt(logWalletPersonaScreeningStarted, {
          entryPoint: entryPointRef.current,
          action: tryAction(),
        });
      },
      openFailed,
      abandonTry: () => {
        if (triesRef.current.state === 'opening') {
          triesRef.current.state = 'closed';
        }
      },
      opened: () => {
        const tries = triesRef.current;
        if (tries.state !== 'opening') {
          return;
        }
        tries.state = 'open';
        tries.readyAt = Date.now();
        trackAttempt(logWalletPersonaOpened, {
          ...tryParameters(),
          loadMs: tries.readyAt - tries.startedAt,
        });
      },
      completed: () => {
        if (triesRef.current.state !== 'open') {
          return;
        }
        const activeMs = getActiveMs();
        triesRef.current.state = 'closed';
        trackAttempt(logWalletPersonaCompleted, { ...tryParameters(), activeMs });
      },
      cancelled: () => {
        const { state } = triesRef.current;
        if (state !== 'open' && state !== 'opening') {
          return;
        }
        const activeMs = getActiveMs();
        triesRef.current.state = 'closed';
        trackAttempt(logWalletPersonaCancelled, { ...tryParameters(), activeMs });
      },
      personaFailed: ({ source, error }: PersonaInquiryFailure) => {
        const reason = getPersonaFailureReason(error);
        if (triesRef.current.state !== 'open') {
          openFailed(source === 'load' ? 'persona_load' : 'persona_error', reason);
          return;
        }
        const activeMs = getActiveMs();
        triesRef.current.state = 'closed';
        trackAttempt(logWalletPersonaError, { ...tryParameters(), reason, activeMs });
      },
      retryClicked: () => {
        trackAttempt(logWalletPersonaRetryClick, {
          entryPoint: entryPointRef.current,
          tryNumber: triesRef.current.count + 1,
        });
      },
      screeningLoadFailed: (error: unknown, errorCount: number) => {
        const statuses = statusesRef.current;
        if (errorCount <= statuses.reportedErrorCount) {
          return;
        }
        statuses.reportedErrorCount = errorCount;
        const tries = triesRef.current;
        const reason = getPersonaFailureReason(error);
        if (tries.state === 'opening' && tries.stage === 'screening_load') {
          openFailed('screening_load', reason);
          return;
        }
        // A try further along still ends on its own, by timing out or opening Persona.
        if (tries.state === 'opening' || tries.state === 'open') {
          return;
        }
        tries.count += 1;
        tries.state = 'closed';
        trackAttempt(logWalletPersonaOpenFailed, {
          ...tryParameters(),
          stage: 'screening_load',
          reason,
        });
      },
      screeningLoaded: () => {
        const tries = triesRef.current;
        if (tries.state === 'opening' && tries.stage === 'screening_load') {
          tries.state = 'closed';
        }
      },
      screeningStatusChanged: (status: CreatorWalletSanctionsScreeningStatus | undefined) => {
        if (status === undefined) {
          return;
        }
        const statuses = statusesRef.current;
        const action = statuses.hasRead ? 'changed' : 'initial';
        statuses.hasRead = true;
        const outcome = getPersonaScreeningOutcome(status);
        if (!outcome || statuses.logged.has(outcome)) {
          return;
        }
        statuses.logged.add(outcome);
        trackAttempt(logWalletPersonaScreeningStatus, {
          entryPoint: entryPointRef.current,
          outcome,
          action,
        });
      },
    };
  }, [trackAttempt]);
};
