import type { QueryClient } from '@tanstack/react-query';
import { MetadataStatus } from '../clients/experienceQuestionnaire';
import { getMetadataStatusQueryOptions } from './queries';

interface FetchQuestionnaireMetadataStatusOptions {
  universeId: number;
  /** Checks an `Incomplete` status once more, for a check right after a save. */
  shouldRecheckIncomplete: boolean;
  recheckDelayMs: number;
}

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

const fetchMetadataStatus = async (queryClient: QueryClient, universeId: number) => {
  const response = await queryClient.fetchQuery({
    ...getMetadataStatusQueryOptions(universeId),
    staleTime: 0,
  });
  return response.status;
};

/** Fetches whether the experience has the name, description and genre a rating needs. */
export const fetchQuestionnaireMetadataStatus = async (
  queryClient: QueryClient,
  { universeId, shouldRecheckIncomplete, recheckDelayMs }: FetchQuestionnaireMetadataStatusOptions,
): Promise<MetadataStatus | undefined> => {
  const status = await fetchMetadataStatus(queryClient, universeId);
  if (status !== MetadataStatus.Incomplete || !shouldRecheckIncomplete) {
    return status;
  }
  // The status can lag behind a save that just landed.
  await wait(recheckDelayMs);
  return fetchMetadataStatus(queryClient, universeId);
};
