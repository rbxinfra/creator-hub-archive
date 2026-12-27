import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CreatorWalletsApiError,
  CreatorWalletSanctionsScreeningStatus,
  type CreatorWalletSanctionsScreening,
  type SanctionsScreeningSession,
} from '@rbx/creator-wallets/core';
import { isIdentityRfiRequired } from '../types/creatorWalletsApi';
import { getPersonaFailureReason } from '../utils/personaTelemetry';
import type { WalletPersonaEntryPoint } from '../utils/walletTelemetry';
import {
  useInitializeSanctionsScreeningEmbedding,
  useSanctionsScreening,
  useStartSanctionsScreening,
} from './useCreatorWalletsApi';
import { usePersonaInquiry } from './usePersonaInquiry';
import {
  type PersonaScreeningTelemetry,
  usePersonaScreeningTelemetry,
} from './usePersonaScreeningTelemetry';

const PollIntervalMs = 2_000;
const SlowPollIntervalMs = 15_000;
// Polling backs off after this long and stops after the deadline; focusing the tab still re-checks.
const FastPollWindowMs = 120_000;
const PollDeadlineMs = 600_000;
// Financial Platform treats an attempt still initializing after 30 seconds as a backend failure.
const StartTimeoutMs = 30_000;
// How long to poll after submission before handing back to the row's status.
const SubmittedPollTimeoutMs = FastPollWindowMs;
// gRPC FAILED_PRECONDITION, which the API returns when the inquiry is no longer current.
const FailedPreconditionCode = 9;

/**
 * - `starting`: screening is being started, or the provider inquiry is being prepared.
 * - `launching`: the Persona session is being fetched.
 * - `open`: the Persona modal is showing.
 * - `submitted`: the creator submitted and the result is being polled.
 */
export type SanctionsScreeningFlowPhase =
  | 'idle'
  | 'starting'
  | 'launching'
  | 'open'
  | 'submitted'
  | 'error';

type StoredPhase = Exclude<SanctionsScreeningFlowPhase, 'launching'>;

const PendingStatuses: ReadonlySet<CreatorWalletSanctionsScreeningStatus | undefined> = new Set([
  CreatorWalletSanctionsScreeningStatus.Starting,
  CreatorWalletSanctionsScreeningStatus.InReview,
]);

const AwaitingResultStatuses: ReadonlySet<CreatorWalletSanctionsScreeningStatus | undefined> =
  new Set([
    undefined,
    CreatorWalletSanctionsScreeningStatus.Starting,
    CreatorWalletSanctionsScreeningStatus.ActionRequired,
  ]);

// The legal name row shows these statuses rather than Try again, even when a refresh fails.
const LoadFailureHiddenStatuses: ReadonlySet<CreatorWalletSanctionsScreeningStatus | undefined> =
  new Set([
    CreatorWalletSanctionsScreeningStatus.Clear,
    CreatorWalletSanctionsScreeningStatus.Blocked,
    CreatorWalletSanctionsScreeningStatus.InReview,
  ]);

const isStaleInquiryError = (error: unknown) =>
  error instanceof CreatorWalletsApiError &&
  typeof error.body === 'object' &&
  error.body !== null &&
  'code' in error.body &&
  error.body.code === FailedPreconditionCode;

const getPollInterval = (elapsedMs: number) => {
  if (elapsedMs < FastPollWindowMs) {
    return PollIntervalMs;
  }
  return elapsedMs < PollDeadlineMs ? SlowPollIntervalMs : false;
};

export interface UseSanctionsScreeningFlowResult {
  screening: CreatorWalletSanctionsScreening | undefined;
  isLoading: boolean;
  isError: boolean;
  phase: SanctionsScreeningFlowPhase;
  begin: () => void;
  retry: () => void;
  /** Try again after a failure: re-reads the screening if it failed to load, otherwise opens Persona again. */
  tryAgain: () => void;
}

export interface UseSanctionsScreeningFlowOptions {
  /** Which flow screens the creator, for telemetry. */
  entryPoint?: WalletPersonaEntryPoint;
  /**
   * Telemetry owned by the caller, so tries keep counting when the component using this flow remounts during the
   * same visit. Defaults to telemetry scoped to this hook.
   */
  telemetry?: PersonaScreeningTelemetry;
  /** Skips loading the screening until it is needed. @default true */
  enabled?: boolean;
}

/**
 * Drives the creator through Persona sanctions screening: start when needed, wait for the provider inquiry, fetch a
 * session, show Persona, then poll until the backend reports a result. The backend is the source of truth throughout;
 * Persona's callbacks only move the UI between phases. A re-screen keeps the existing decision's status, so a submitted
 * one awaits Financial Platform resolving it instead of a status change.
 */
export function useSanctionsScreeningFlow({
  entryPoint = 'basic_information',
  telemetry: callerTelemetry,
  enabled = true,
}: UseSanctionsScreeningFlowOptions = {}): UseSanctionsScreeningFlowResult {
  const ownTelemetry = usePersonaScreeningTelemetry(entryPoint);
  const telemetry = callerTelemetry ?? ownTelemetry;
  const [storedPhase, setStoredPhase] = useState<StoredPhase>('idle');
  const [session, setSession] = useState<SanctionsScreeningSession | null>(null);
  const { mutateAsync: startScreening } = useStartSanctionsScreening();
  const { mutateAsync: initializeEmbedding, isPending: isLaunching } =
    useInitializeSanctionsScreeningEmbedding();
  const isLaunchingRef = useRef(false);
  // Bumped whenever the flow moves on, so a launch that resolves afterwards cannot reopen Persona.
  const flowGenerationRef = useRef(0);
  const pollingSinceRef = useRef<number | null>(null);
  const isPollingPhaseRef = useRef(false);

  const query = useSanctionsScreening({
    enabled,
    refetchOnWindowFocus: 'always',
    refetchInterval: (currentQuery) => {
      const status = currentQuery.state.data?.sanctionsScreening?.status;
      if (!isPollingPhaseRef.current && !PendingStatuses.has(status)) {
        pollingSinceRef.current = null;
        return false;
      }
      pollingSinceRef.current ??= Date.now();
      return getPollInterval(Date.now() - pollingSinceRef.current);
    },
  });
  const { refetch } = query;
  const screening = query.data?.sanctionsScreening;
  const screeningStatus = screening?.status;
  useEffect(() => {
    telemetry.screeningStatusChanged(screeningStatus);
  }, [screeningStatus, telemetry]);

  let phase: SanctionsScreeningFlowPhase = storedPhase;
  if (storedPhase === 'starting' && isLaunching) {
    phase = 'launching';
  } else if (
    storedPhase === 'submitted' &&
    !AwaitingResultStatuses.has(screening?.status) &&
    !isIdentityRfiRequired(screening)
  ) {
    phase = 'idle';
  }
  const isLoadFailureShown =
    query.isError && phase !== 'submitted' && !LoadFailureHiddenStatuses.has(screening?.status);
  const { error: queryError, errorUpdateCount, isError: isQueryError, isSuccess } = query;
  useEffect(() => {
    if (isLoadFailureShown) {
      telemetry.screeningLoadFailed(queryError, errorUpdateCount);
    } else if (isSuccess) {
      telemetry.screeningLoaded();
    }
  }, [errorUpdateCount, isLoadFailureShown, isSuccess, queryError, telemetry]);
  const isPollingPhase = phase === 'starting' || phase === 'launching' || phase === 'submitted';
  useEffect(() => {
    isPollingPhaseRef.current = isPollingPhase;
  }, [isPollingPhase]);

  const moveTo = useCallback((nextPhase: StoredPhase) => {
    flowGenerationRef.current += 1;
    setStoredPhase(nextPhase);
  }, []);

  const launch = useCallback(async () => {
    if (isLaunchingRef.current) {
      return;
    }
    isLaunchingRef.current = true;
    const generation = flowGenerationRef.current;
    const isCurrent = () => generation === flowGenerationRef.current;
    try {
      let nextSession: SanctionsScreeningSession | null = null;
      let launchError: unknown;
      try {
        nextSession = await initializeEmbedding();
      } catch (error) {
        if (!isStaleInquiryError(error)) {
          console.error('Failed to open sanctions screening', error);
          if (isCurrent()) {
            telemetry.openFailed('initialize_embedding', getPersonaFailureReason(error));
            moveTo('error');
          }
          return;
        }
        // A refreshed inquiry makes the last one stale, so re-read the screening and try once more if it is still
        // launchable.
        const { data } = await refetch();
        if (!isCurrent()) {
          return;
        }
        if (!data?.sanctionsScreening?.canLaunchProvider) {
          telemetry.abandonTry();
          moveTo('idle');
          return;
        }
        nextSession = await initializeEmbedding().catch((retryError: unknown) => {
          console.error('Failed to open sanctions screening', retryError);
          launchError = retryError;
          return null;
        });
      }
      if (!isCurrent()) {
        return;
      }
      if (nextSession) {
        setSession(nextSession);
        setStoredPhase('open');
      } else {
        telemetry.openFailed('initialize_embedding', getPersonaFailureReason(launchError));
        moveTo('error');
      }
    } finally {
      isLaunchingRef.current = false;
    }
  }, [initializeEmbedding, moveTo, refetch, telemetry]);

  const begin = useCallback(() => {
    telemetry.startTry(screening?.canLaunchProvider ? 'initialize_embedding' : 'start_screening');
    moveTo('starting');
    pollingSinceRef.current = null;
    if (!screening?.canLaunchProvider) {
      telemetry.screeningStarted();
      const generation = flowGenerationRef.current;
      startScreening().catch((error: unknown) => {
        console.error('Failed to start sanctions screening', error);
        if (generation === flowGenerationRef.current) {
          telemetry.openFailed('start_screening', getPersonaFailureReason(error));
          moveTo('error');
        }
      });
    }
  }, [moveTo, screening?.canLaunchProvider, startScreening, telemetry]);

  useEffect(
    () => () => {
      flowGenerationRef.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (storedPhase === 'starting' && screening?.canLaunchProvider) {
      telemetry.reachedStage('initialize_embedding');
      void launch();
    }
  }, [launch, storedPhase, screening?.canLaunchProvider, telemetry]);

  // The backend can keep reporting a submitted re-screen as launchable while it processes the submission, so it stays
  // submitted until Financial Platform resolves it instead of offering the request again.
  const isAwaitingRescreen = storedPhase === 'submitted' && isIdentityRfiRequired(screening);
  useEffect(() => {
    if ((storedPhase !== 'starting' && storedPhase !== 'submitted') || isAwaitingRescreen) {
      return undefined;
    }
    const timeout = setTimeout(
      () => {
        if (storedPhase === 'starting') {
          telemetry.timedOut();
          moveTo('error');
        } else {
          moveTo('idle');
        }
      },
      storedPhase === 'starting' ? StartTimeoutMs : SubmittedPollTimeoutMs,
    );
    return () => clearTimeout(timeout);
  }, [isAwaitingRescreen, moveTo, storedPhase, telemetry]);

  const closeSession = useCallback(
    (nextPhase: StoredPhase) => {
      setSession(null);
      moveTo(nextPhase);
      void refetch();
    },
    [moveTo, refetch],
  );

  usePersonaInquiry(session, {
    onReady: telemetry.opened,
    onComplete: () => {
      telemetry.completed();
      closeSession('submitted');
    },
    onCancel: () => {
      telemetry.cancelled();
      closeSession('idle');
    },
    onError: (failure) => {
      telemetry.personaFailed(failure);
      closeSession('error');
    },
  });

  const retry = useCallback(() => {
    moveTo('idle');
    void refetch();
  }, [moveTo, refetch]);

  const tryAgain = useCallback(() => {
    telemetry.retryClicked();
    if (isQueryError) {
      telemetry.startTry('screening_load');
      retry();
    } else {
      begin();
    }
  }, [begin, isQueryError, retry, telemetry]);

  return {
    screening,
    isLoading: query.isLoading,
    isError: query.isError,
    phase,
    begin,
    retry,
    tryAgain,
  };
}
