import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CreatorWalletsApiError,
  CreatorWalletSanctionsScreeningStatus,
  type CreatorWalletSanctionsScreening,
  type SanctionsScreeningSession,
} from '@rbx/creator-wallets/core';
import {
  useInitializeSanctionsScreeningEmbedding,
  useSanctionsScreening,
  useStartSanctionsScreening,
} from './useCreatorWalletsApi';
import { usePersonaInquiry } from './usePersonaInquiry';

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
}

/**
 * Drives the creator through Persona sanctions screening: start when needed, wait for the provider inquiry, fetch a
 * session, show Persona, then poll until the backend reports a result. The backend is the source of truth throughout;
 * Persona's callbacks only move the UI between phases.
 */
export function useSanctionsScreeningFlow(): UseSanctionsScreeningFlowResult {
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

  let phase: SanctionsScreeningFlowPhase = storedPhase;
  if (storedPhase === 'starting' && isLaunching) {
    phase = 'launching';
  } else if (storedPhase === 'submitted' && !AwaitingResultStatuses.has(screening?.status)) {
    phase = 'idle';
  }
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
      try {
        nextSession = await initializeEmbedding();
      } catch (error) {
        if (!isStaleInquiryError(error)) {
          console.error('Failed to open sanctions screening', error);
          if (isCurrent()) {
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
          moveTo('idle');
          return;
        }
        nextSession = await initializeEmbedding().catch((retryError: unknown) => {
          console.error('Failed to open sanctions screening', retryError);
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
        moveTo('error');
      }
    } finally {
      isLaunchingRef.current = false;
    }
  }, [initializeEmbedding, moveTo, refetch]);

  const begin = useCallback(() => {
    moveTo('starting');
    pollingSinceRef.current = null;
    if (!screening?.canLaunchProvider) {
      const generation = flowGenerationRef.current;
      startScreening().catch((error: unknown) => {
        console.error('Failed to start sanctions screening', error);
        if (generation === flowGenerationRef.current) {
          moveTo('error');
        }
      });
    }
  }, [moveTo, screening?.canLaunchProvider, startScreening]);

  useEffect(
    () => () => {
      flowGenerationRef.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (storedPhase === 'starting' && screening?.canLaunchProvider) {
      void launch();
    }
  }, [launch, storedPhase, screening?.canLaunchProvider]);

  useEffect(() => {
    if (storedPhase !== 'starting' && storedPhase !== 'submitted') {
      return undefined;
    }
    const timeout = setTimeout(
      () => moveTo(storedPhase === 'starting' ? 'error' : 'idle'),
      storedPhase === 'starting' ? StartTimeoutMs : SubmittedPollTimeoutMs,
    );
    return () => clearTimeout(timeout);
  }, [moveTo, storedPhase]);

  const closeSession = useCallback(
    (nextPhase: StoredPhase) => {
      setSession(null);
      moveTo(nextPhase);
      void refetch();
    },
    [moveTo, refetch],
  );

  usePersonaInquiry(session, {
    onComplete: () => closeSession('submitted'),
    onCancel: () => closeSession('idle'),
    onError: () => closeSession('error'),
  });

  const retry = useCallback(() => {
    moveTo('idle');
    void refetch();
  }, [moveTo, refetch]);

  return {
    screening,
    isLoading: query.isLoading,
    isError: query.isError,
    phase,
    begin,
    retry,
  };
}
