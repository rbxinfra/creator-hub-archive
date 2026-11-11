import type { QueryClient } from '@tanstack/react-query';
import type { GetQuestionnairePublishStatusListResponse } from '../clients/experienceQuestionnaire';
import { getQuestionnairePublishStatusListQueryOptions } from './queries';

export type TQuestionnairePublishStatusOutcome = 'accepted' | 'failed' | 'timeout';

export interface TQuestionnairePublishStatusPollOptions {
  /** Defaults to 3 seconds. */
  intervalMs?: number;
  /** Lowercase states that end the poll as `accepted`; defaults to pending or assigned. */
  acceptedStates?: readonly string[];
}

interface TQuestionnairePublishStatusSnapshotEntry {
  externalState?: string;
  updatedUtcMs?: number;
}

/** Each status's state and last update before a publish, by status id. */
export type TQuestionnairePublishStatusSnapshot = ReadonlyMap<
  number,
  TQuestionnairePublishStatusSnapshotEntry
>;

/**
 * Which statuses can be the publish's, given the statuses before it, so an earlier publish that
 * settles meanwhile isn't taken for it:
 * - `newRowOnly`: only a status absent before, since a creator's own publish always adds one.
 * - `acceptance`: also a status that failed before and has since been updated, one that moved
 *   into pending, or one still pending that has since been updated, since accepting a review may
 *   rerun an existing status. Accepting an under-18 review reruns the creator's status, which is
 *   pending while the review is open, keeps the creator's IARC questionnaire, and is updated when
 *   the rerun starts. A pending status that has since settled isn't taken.
 */
export type TQuestionnairePublishStatusMatch = 'newRowOnly' | 'acceptance';

interface WaitForQuestionnairePublishStatusOptions extends TQuestionnairePublishStatusPollOptions {
  universeId: number;
  /** Preferred among the publish's candidate statuses, which are otherwise taken newest first. */
  additionalQuestionnaireId: string;
  /** The statuses before the publish. */
  existingStatuses: TQuestionnairePublishStatusSnapshot;
  match: TQuestionnairePublishStatusMatch;
}

type TQuestionnairePublishStatus = NonNullable<
  GetQuestionnairePublishStatusListResponse['statuses']
>[number];

const FAILED_STATES: readonly string[] = ['failed', 'error', 'rejected'];
const DEFAULT_ACCEPTED_STATES: readonly string[] = ['pending', 'assigned'];
const DEFAULT_POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 10;

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

const fetchPublishStatusList = (queryClient: QueryClient, universeId: number) =>
  queryClient.fetchQuery({
    ...getQuestionnairePublishStatusListQueryOptions(universeId),
    staleTime: 0,
  });

const toSnapshotEntry = (
  status: TQuestionnairePublishStatus,
): TQuestionnairePublishStatusSnapshotEntry => {
  const updatedUtcMs = status.updatedUtc ? new Date(status.updatedUtc).getTime() : Number.NaN;
  return {
    externalState: status.externalState?.toLowerCase(),
    updatedUtcMs: Number.isNaN(updatedUtcMs) ? undefined : updatedUtcMs,
  };
};

const isPublishCandidate = (
  status: TQuestionnairePublishStatus,
  existingStatuses: TQuestionnairePublishStatusSnapshot,
  match: TQuestionnairePublishStatusMatch,
) => {
  const before = typeof status.id === 'number' ? existingStatuses.get(status.id) : undefined;
  if (!before) {
    return true;
  }
  if (match === 'newRowOnly') {
    return false;
  }
  const now = toSnapshotEntry(status);
  const wasFailed =
    before.externalState !== undefined && FAILED_STATES.includes(before.externalState);
  const wasUpdated =
    now.updatedUtcMs !== undefined &&
    (before.updatedUtcMs === undefined || now.updatedUtcMs > before.updatedUtcMs);
  const isPending = now.externalState === 'pending';
  const wasPending = before.externalState === 'pending';
  return (wasFailed && wasUpdated) || (isPending && (!wasPending || wasUpdated));
};

export const fetchQuestionnairePublishStatusSnapshot = async (
  queryClient: QueryClient,
  universeId: number,
): Promise<TQuestionnairePublishStatusSnapshot> => {
  const response = await fetchPublishStatusList(queryClient, universeId);
  const snapshot = new Map<number, TQuestionnairePublishStatusSnapshotEntry>();
  (response?.statuses ?? []).forEach((status) => {
    if (typeof status.id === 'number') {
      snapshot.set(status.id, toSnapshotEntry(status));
    }
  });
  return snapshot;
};

export const waitForQuestionnairePublishStatus = async (
  queryClient: QueryClient,
  {
    universeId,
    additionalQuestionnaireId,
    existingStatuses,
    match,
    intervalMs = DEFAULT_POLL_INTERVAL_MS,
    acceptedStates = DEFAULT_ACCEPTED_STATES,
  }: WaitForQuestionnairePublishStatusOptions,
): Promise<TQuestionnairePublishStatusOutcome> => {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    const response = await fetchPublishStatusList(queryClient, universeId);
    const candidates = (response?.statuses ?? []).filter((status) =>
      isPublishCandidate(status, existingStatuses, match),
    );
    const submission =
      candidates.find((status) => status.robloxQuestionnaireId === additionalQuestionnaireId) ??
      candidates[0];
    const externalState = submission?.externalState?.toLowerCase();
    if (externalState !== undefined && FAILED_STATES.includes(externalState)) {
      return 'failed';
    }
    if (externalState !== undefined && acceptedStates.includes(externalState)) {
      return 'accepted';
    }
    if (attempt < MAX_POLL_ATTEMPTS - 1) {
      await wait(intervalMs);
    }
  }
  return 'timeout';
};
