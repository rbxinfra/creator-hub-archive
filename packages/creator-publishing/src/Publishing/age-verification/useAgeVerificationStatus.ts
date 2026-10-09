import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCreatorPublishPermissionsQueryOptions,
  getUniverseAgeEstimationStatusQueryOptions,
  isAgeEstimationVerified,
  isIdVerificationFulfilled,
} from '../../queries/coreContentQueries';
import {
  PublishingAgeVerificationStatus,
  type TPublishingAgeVerificationStatus,
} from '../../telemetry/publishingEvents';

const PollingIntervalMs = 5_000;
const PollingTimeoutMs = 30 * 60_000;

export const AgeVerificationPollingStopReason = {
  Error: 'error',
  Stopped: 'stopped',
  Timeout: 'timeout',
  Verified: 'verified',
} as const;

export type TAgeVerificationPollingStopReason =
  (typeof AgeVerificationPollingStopReason)[keyof typeof AgeVerificationPollingStopReason];

export type TAgeVerificationPollingCallbacks = {
  onStopped?: (reason: TAgeVerificationPollingStopReason) => void;
  /** Poll publish permissions for this user instead of universe age estimation. */
  idVerificationUserId?: number;
};

export type TAgeVerificationStatusResult = {
  status: TPublishingAgeVerificationStatus | undefined;
  canInvitePlaytesters: boolean;
  startPolling: (callbacks?: TAgeVerificationPollingCallbacks) => void;
  stopPolling: VoidFunction;
  isPolling: boolean;
};

const useAgeVerificationStatus = (universeId: number): TAgeVerificationStatusResult => {
  const queryClient = useQueryClient();
  const query = useQuery(getUniverseAgeEstimationStatusQueryOptions(universeId));
  const [isPolling, setIsPolling] = useState(false);
  const mountedRef = useRef(true);
  const pollingSessionRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timeoutTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callbacksRef = useRef<TAgeVerificationPollingCallbacks | undefined>(undefined);

  const finishPolling = useCallback((reason: TAgeVerificationPollingStopReason) => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    if (timeoutTimerRef.current !== undefined) {
      clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = undefined;
    }
    pollingSessionRef.current += 1;
    if (!mountedRef.current) {
      return;
    }
    setIsPolling(false);
    const callbacks = callbacksRef.current;
    callbacksRef.current = undefined;
    callbacks?.onStopped?.(reason);
  }, []);

  const stopPolling = useCallback(() => {
    if (callbacksRef.current !== undefined) {
      finishPolling(AgeVerificationPollingStopReason.Stopped);
    }
  }, [finishPolling]);

  const startPolling = useCallback(
    (callbacks: TAgeVerificationPollingCallbacks = {}) => {
      if (callbacksRef.current !== undefined) {
        return;
      }

      const session = pollingSessionRef.current + 1;
      pollingSessionRef.current = session;
      callbacksRef.current = callbacks;
      const { idVerificationUserId } = callbacks;
      setIsPolling(true);
      timeoutTimerRef.current = setTimeout(
        () => finishPolling(AgeVerificationPollingStopReason.Timeout),
        PollingTimeoutMs,
      );

      const poll = async (): Promise<void> => {
        if (!mountedRef.current || pollingSessionRef.current !== session) {
          return;
        }

        try {
          const verified =
            idVerificationUserId === undefined
              ? isAgeEstimationVerified(
                  await queryClient.fetchQuery({
                    ...getUniverseAgeEstimationStatusQueryOptions(universeId),
                    retry: false,
                    staleTime: 0,
                  }),
                )
              : isIdVerificationFulfilled(
                  await queryClient.fetchQuery({
                    ...getCreatorPublishPermissionsQueryOptions(idVerificationUserId),
                    retry: false,
                    staleTime: 0,
                  }),
                );
          if (!mountedRef.current || pollingSessionRef.current !== session) {
            return;
          }
          if (verified) {
            finishPolling(AgeVerificationPollingStopReason.Verified);
            return;
          }
        } catch {
          if (!mountedRef.current || pollingSessionRef.current !== session) {
            return;
          }
        }

        timerRef.current = setTimeout(() => {
          void poll();
        }, PollingIntervalMs);
      };

      void poll();
    },
    [finishPolling, queryClient, universeId],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pollingSessionRef.current += 1;
      if (timerRef.current !== undefined) {
        clearTimeout(timerRef.current);
      }
      if (timeoutTimerRef.current !== undefined) {
        clearTimeout(timeoutTimerRef.current);
      }
      callbacksRef.current = undefined;
    };
  }, []);

  const status: TPublishingAgeVerificationStatus | undefined = query.isLoading
    ? undefined
    : query.isError
      ? PublishingAgeVerificationStatus.Unknown
      : isAgeEstimationVerified(query.data);
  const canInvitePlaytesters = query.data?.canInvitePlaytesters === true;

  return useMemo(
    () => ({ status, canInvitePlaytesters, startPolling, stopPolling, isPolling }),
    [canInvitePlaytesters, isPolling, startPolling, status, stopPolling],
  );
};

export default useAgeVerificationStatus;
