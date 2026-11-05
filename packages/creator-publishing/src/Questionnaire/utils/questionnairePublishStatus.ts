import type { QueryClient } from '@tanstack/react-query';
import { getQuestionnairePublishStatusListQueryOptions } from './queries';

export type TQuestionnairePublishStatusOutcome = 'accepted' | 'failed' | 'timeout';

interface WaitForQuestionnairePublishStatusOptions {
  universeId: number;
  mainQuestionnaireId: string;
  additionalQuestionnaireId: string;
  /** Status ids that existed before the publish, so an earlier identical submission is ignored. */
  existingStatusIds: ReadonlySet<number>;
}

const FAILED_STATES: readonly string[] = ['failed', 'error', 'rejected'];
const ACCEPTED_STATES: readonly string[] = ['pending', 'assigned'];
const POLL_INTERVAL_MS = 3000;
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

export const fetchQuestionnairePublishStatusIds = async (
  queryClient: QueryClient,
  universeId: number,
): Promise<ReadonlySet<number>> => {
  const response = await fetchPublishStatusList(queryClient, universeId);
  return new Set(
    (response?.statuses ?? [])
      .map((status) => status.id)
      .filter((id): id is number => typeof id === 'number'),
  );
};

export const waitForQuestionnairePublishStatus = async (
  queryClient: QueryClient,
  {
    universeId,
    mainQuestionnaireId,
    additionalQuestionnaireId,
    existingStatusIds,
  }: WaitForQuestionnairePublishStatusOptions,
): Promise<TQuestionnairePublishStatusOutcome> => {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    const response = await fetchPublishStatusList(queryClient, universeId);
    const submission = (response?.statuses ?? []).find(
      (status) =>
        !existingStatusIds.has(status.id ?? -1) &&
        status.iarcQuestionnaireId === mainQuestionnaireId &&
        status.robloxQuestionnaireId === additionalQuestionnaireId,
    );
    const externalState = submission?.externalState?.toLowerCase();
    if (externalState !== undefined && FAILED_STATES.includes(externalState)) {
      return 'failed';
    }
    if (externalState !== undefined && ACCEPTED_STATES.includes(externalState)) {
      return 'accepted';
    }
    if (attempt < MAX_POLL_ATTEMPTS - 1) {
      await wait(POLL_INTERVAL_MS);
    }
  }
  return 'timeout';
};
