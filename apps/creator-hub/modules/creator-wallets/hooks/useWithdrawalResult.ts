import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import {
  type GetWithdrawalResponse,
  type WalletTarget,
  WithdrawalSubmissionStatus,
} from '@rbx/creator-wallets/core';
import { creatorWalletsKeys, useCreatorWalletsClient } from '@rbx/creator-wallets/react';

/** `timed_out` is kept apart from `failed` for telemetry; creators see both as a failed transfer. */
export type WithdrawalOutcome = 'accepted' | 'failed' | 'timed_out';

export const WithdrawalPollIntervalMs = 1500;
/** A withdrawal the provider has not answered by then is reported as timed out. */
export const WithdrawalResultTimeoutMs = 20_000;

type Submission = {
  moneyMovementIntentId: string;
  submittedAt: number;
  resolve: (outcome: WithdrawalOutcome) => void;
};

const isAnswered = (response: GetWithdrawalResponse | undefined) =>
  response?.status === WithdrawalSubmissionStatus.Accepted ||
  response?.status === WithdrawalSubmissionStatus.Failed;

/**
 * Polls `GetWithdrawal` after `InitiateWithdrawal` returns, until the payout provider accepts or
 * rejects the withdrawal or {@link WithdrawalResultTimeoutMs} passes, then calls `onResult` once.
 * A failed poll is tried again on the next interval. Polling stops on unmount without a result.
 */
export function useWithdrawalResult(
  target: WalletTarget | undefined,
  onResult: (outcome: WithdrawalOutcome) => void,
) {
  const client = useCreatorWalletsClient();
  const groupId = target?.groupId;
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [expiredSubmission, setExpiredSubmission] = useState<Submission | null>(null);
  const isExpired = submission !== null && expiredSubmission === submission;
  const reportedSubmissionRef = useRef<Submission | null>(null);
  const onResultRef = useRef(onResult);
  useLayoutEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const { data } = useQuery({
    queryKey: creatorWalletsKeys.withdrawal(submission?.moneyMovementIntentId ?? '', groupId),
    queryFn:
      submission && !isExpired
        ? ({ signal }) =>
            client.getWithdrawal(submission.moneyMovementIntentId, groupId, { signal })
        : skipToken,
    refetchInterval: (query) =>
      isAnswered(query.state.data) ||
      submission === null ||
      Date.now() - submission.submittedAt >= WithdrawalResultTimeoutMs
        ? false
        : WithdrawalPollIntervalMs,
    refetchIntervalInBackground: true,
    // An answer is final, so focus or reconnect never reads it again.
    staleTime: (query) => (isAnswered(query.state.data) ? Infinity : 0),
    retry: false,
  });

  useEffect(() => {
    if (submission === null) {
      return undefined;
    }
    // Ends the wait even while a poll is still in flight.
    const timer = setTimeout(
      () => setExpiredSubmission(submission),
      submission.submittedAt + WithdrawalResultTimeoutMs - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [submission]);

  const outcome: WithdrawalOutcome | undefined =
    submission === null
      ? undefined
      : data?.status === WithdrawalSubmissionStatus.Accepted
        ? 'accepted'
        : data?.status === WithdrawalSubmissionStatus.Failed
          ? 'failed'
          : isExpired
            ? 'timed_out'
            : undefined;
  useEffect(() => {
    if (outcome !== undefined && submission !== reportedSubmissionRef.current) {
      reportedSubmissionRef.current = submission;
      onResultRef.current(outcome);
      submission?.resolve(outcome);
    }
  }, [outcome, submission]);

  /**
   * The id is the opaque int64 string `InitiateWithdrawal` returned; it is never parsed. Resolves
   * with the outcome after `onResult` runs.
   */
  const waitForResult = useCallback(
    (moneyMovementIntentId: string) =>
      new Promise<WithdrawalOutcome>((resolve) => {
        setSubmission({ moneyMovementIntentId, submittedAt: Date.now(), resolve });
      }),
    [],
  );

  return { isWaiting: submission !== null && outcome === undefined, waitForResult };
}
