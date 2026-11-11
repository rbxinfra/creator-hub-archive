import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getResponseFromError } from '../clients/getResponseFromError';
import {
  fetchAdditionalQuestionnaireId,
  getAdditionalQuestionnaireAnswersQueryKeyPrefix,
  getAnswersByUniverseIdQueryKey,
  getDetailedGuidelinesV2QueryKey,
  getModeratorAssistanceQueryKey,
  getQuestionnairePublishStatusListQueryKey,
  useModeratorAssistance,
  usePublishQuestionnaires,
  useSaveAnswers,
  useSaveProposedResponse,
} from '../utils/queries';
import {
  fetchQuestionnairePublishStatusSnapshot,
  type TQuestionnairePublishStatusOutcome,
  type TQuestionnairePublishStatusPollOptions,
  waitForQuestionnairePublishStatus,
} from '../utils/questionnairePublishStatus';
import { clearUnsavedAnswers } from '../utils/unsavedAnswersStorage';

export interface TModeratorProposal {
  mainQuestionnaireId: string;
  additionalQuestionnaireId: string;
  submittedUtc?: Date | null;
}

interface TAcceptProposalOptions extends TQuestionnairePublishStatusPollOptions {
  /** The proposal the creator is looking at; defaults to the loaded one. */
  proposal?: TModeratorProposal;
}

/** A moderator's proposed answers awaiting the creator, and the actions on them. */
const useModeratorProposal = (universeId: number, { enabled }: { enabled: boolean }) => {
  const queryClient = useQueryClient();
  const {
    data: moderatorAssistance,
    isLoading: isModeratorAssistanceLoading,
    isError,
  } = useModeratorAssistance(universeId, { enabled });
  const { mutateAsync: publishQuestionnaires, isPending: isPublishing } =
    usePublishQuestionnaires(universeId);
  const { mutateAsync: saveProposedResponse, isPending: isCopying } =
    useSaveProposedResponse(universeId);
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const [isPollingStatus, setIsPollingStatus] = useState(false);

  const mainQuestionnaireId = moderatorAssistance?.iarcQuestionnaireId;
  const additionalQuestionnaireId = moderatorAssistance?.robloxQuestionnaireId;
  const submittedUtc = moderatorAssistance?.submittedUtc;
  // The service itself hides a review while its acceptance is in flight.
  const proposal = useMemo<TModeratorProposal | undefined>(
    () =>
      moderatorAssistance?.status === 'awaiting_acceptance' &&
      mainQuestionnaireId &&
      additionalQuestionnaireId
        ? { mainQuestionnaireId, additionalQuestionnaireId, submittedUtc }
        : undefined,
    [additionalQuestionnaireId, mainQuestionnaireId, moderatorAssistance?.status, submittedUtc],
  );

  // The proposed answers replace the drafts, and with them any copies kept on this device.
  const refreshDrafts = useCallback(() => {
    clearUnsavedAnswers(universeId);
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: getAnswersByUniverseIdQueryKey(universeId) }),
      queryClient.invalidateQueries({
        queryKey: getAdditionalQuestionnaireAnswersQueryKeyPrefix(),
      }),
    ]);
  }, [queryClient, universeId]);

  // Whatever the outcome, the review, ratings and statuses come from the service again, so a
  // stale Accept can't stay up for an acceptance the service already has in flight.
  const refreshAcceptance = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: getModeratorAssistanceQueryKey(universeId) }),
        queryClient.invalidateQueries({ queryKey: getDetailedGuidelinesV2QueryKey(universeId) }),
        queryClient.invalidateQueries({
          queryKey: getQuestionnairePublishStatusListQueryKey(universeId),
        }),
      ]),
    [queryClient, universeId],
  );

  /**
   * Publishes the proposal and waits for its status. Without the statuses before the publish its
   * status can't be told apart, so it refreshes without waiting and reports a `timeout`.
   */
  const acceptProposal = useCallback(
    async ({
      proposal: acceptedProposal = proposal,
      ...pollOptions
    }: TAcceptProposalOptions = {}): Promise<TQuestionnairePublishStatusOutcome> => {
      if (!acceptedProposal) {
        throw new Error('There is no proposal to accept.');
      }
      setIsPollingStatus(true);
      try {
        const existingStatuses = await fetchQuestionnairePublishStatusSnapshot(
          queryClient,
          universeId,
        ).catch(() => null);
        await publishQuestionnaires({
          mainQuestionnaireId: acceptedProposal.mainQuestionnaireId,
          additionalQuestionnaireId: acceptedProposal.additionalQuestionnaireId,
          submissionState: 'Proposed',
        });
        // Refreshing before the status registers would show tables with no ratings.
        const outcome = existingStatuses
          ? await waitForQuestionnairePublishStatus(queryClient, {
              universeId,
              additionalQuestionnaireId: acceptedProposal.additionalQuestionnaireId,
              existingStatuses,
              match: 'acceptance',
              ...pollOptions,
            })
          : 'timeout';
        await Promise.all([refreshDrafts(), refreshAcceptance()]);
        return outcome;
      } catch (error) {
        await refreshAcceptance();
        throw error;
      } finally {
        setIsPollingStatus(false);
      }
    },
    [proposal, publishQuestionnaires, queryClient, refreshAcceptance, refreshDrafts, universeId],
  );

  /** Overwrites the creator's draft with the proposed answers. */
  const copyProposalToDraft = useCallback(async () => {
    await saveProposedResponse();
    await refreshDrafts();
  }, [refreshDrafts, saveProposedResponse]);

  /** Empties both drafts; the server deletes every answer not sent. */
  const clearDraft = useCallback(
    async (
      drafts: Pick<TModeratorProposal, 'mainQuestionnaireId' | 'additionalQuestionnaireId'>,
    ) => {
      const clearAdditionalDraft = async () => {
        try {
          await saveAnswers({ questionnaireId: drafts.additionalQuestionnaireId, answers: [] });
        } catch (error) {
          // A 409 means it isn't the creator's current Roblox questionnaire, which their latest
          // IARC submission picks. Clear that one; drafts are per question, so shared answers go.
          if (getResponseFromError(error)?.status !== 409) {
            throw error;
          }
          const currentId = await fetchAdditionalQuestionnaireId(universeId);
          if (currentId) {
            await saveAnswers({ questionnaireId: currentId, answers: [] });
          }
        }
      };
      const results = await Promise.allSettled([
        saveAnswers({ questionnaireId: drafts.mainQuestionnaireId, answers: [] }),
        clearAdditionalDraft(),
      ]);
      // After both settle, since a partial failure may still have cleared one draft.
      await refreshDrafts();
      const failure = results.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );
      if (failure) {
        throw failure.reason;
      }
    },
    [refreshDrafts, saveAnswers, universeId],
  );

  return {
    proposal,
    /** Only while `enabled`. */
    isLoading: isModeratorAssistanceLoading,
    /** The moderator review failed to load. */
    isError,
    acceptProposal,
    copyProposalToDraft,
    clearDraft,
    isAccepting: isPublishing || isPollingStatus,
    isCopying,
  };
};

export default useModeratorProposal;
