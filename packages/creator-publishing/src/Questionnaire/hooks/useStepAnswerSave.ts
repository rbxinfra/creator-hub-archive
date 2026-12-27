import { useCallback, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAuthenticatedUserQueryOptions } from '../../queries/usersQueries';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../constants/questionnaireConstants';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer } from '../interfaces/types';
import { useSaveAnswers } from '../utils/queries';
import { storeUnsavedAnswers, type UnsavedAnswersKey } from '../utils/unsavedAnswersStorage';
import useQuestionnaireToast from './useQuestionnaireToast';
import useSerializedSave from './useSerializedSave';

interface UseStepAnswerSaveOptions {
  universeId: number;
  questionnaireId: string | undefined;
  pendingAnswers: ValidatedAnswer[];
  isEmbedded: boolean;
  onBusyChange?: (isBusy: boolean) => void;
  mutationOptions?: Parameters<typeof useSaveAnswers>[1];
}

const useStepAnswerSave = ({
  universeId,
  questionnaireId,
  pendingAnswers,
  isEmbedded,
  onBusyChange,
  mutationOptions,
}: UseStepAnswerSaveOptions) => {
  const { showToastUserError } = useQuestionnaireToast();
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId, mutationOptions);
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | 'failed' | null>(null);
  // The answers last known to be on the server, which a kept unsaved copy builds on.
  const serverAnswersRef = useRef<ValidatedAnswer[]>([]);
  // Kept answers are per creator; switching accounts reloads, so the lookup never goes stale.
  const { data: authenticatedUser, isPending: isUserPending } = useQuery({
    ...getAuthenticatedUserQueryOptions(),
    enabled: isEmbedded,
    staleTime: Infinity,
  });
  const userId = authenticatedUser?.id;
  // `null` keeps nothing, e.g. when the creator couldn't be looked up.
  const unsavedAnswersKey = useMemo<UnsavedAnswersKey | null>(
    () =>
      userId === undefined || !questionnaireId ? null : { userId, universeId, questionnaireId },
    [questionnaireId, universeId, userId],
  );

  const persistAnswers = useCallback(
    async (answers: ValidatedAnswer[]): Promise<boolean> => {
      if (!questionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
        );
        return false;
      }

      try {
        await saveAnswers({ questionnaireId, answers });
        return true;
      } catch (e) {
        // The embedded footer shows the failure with a retry instead.
        if (!isEmbedded) {
          networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
        }
        return false;
      }
    },
    [isEmbedded, questionnaireId, showToastUserError, saveAnswers],
  );
  const handleAutosavingChange = useCallback(
    (isBusy: boolean) => {
      setIsAutosaving(isBusy);
      onBusyChange?.(isBusy);
    },
    [onBusyChange],
  );
  // Sets the status before the queue reports idle, so "Saved" only follows the newest answers.
  const persistQueuedAnswers = useCallback(
    async (answers: ValidatedAnswer[]): Promise<boolean> => {
      const didSave = await persistAnswers(answers);
      setSaveStatus(didSave ? 'saved' : 'failed');
      if (didSave) {
        serverAnswersRef.current = answers;
      }
      if (unsavedAnswersKey) {
        storeUnsavedAnswers(
          unsavedAnswersKey,
          didSave ? null : { answers, serverAnswers: serverAnswersRef.current },
        );
      }
      return didSave;
    },
    [persistAnswers, unsavedAnswersKey],
  );
  const enqueueSave = useSerializedSave(persistQueuedAnswers, handleAutosavingChange);

  const handleSave = useCallback(
    async (answersToSave?: ValidatedAnswer[]): Promise<boolean> => {
      const answers = answersToSave ?? pendingAnswers;
      if (isEmbedded) {
        return enqueueSave(answers);
      }

      // The content-rating page keeps its unqueued saves.
      handleAutosavingChange(true);
      const didSave = await persistAnswers(answers);
      if (didSave) {
        setSaveStatus('saved');
      }
      handleAutosavingChange(false);
      return didSave;
    },
    [enqueueSave, handleAutosavingChange, isEmbedded, pendingAnswers, persistAnswers],
  );

  return {
    handleSave,
    isAutosaving,
    saveStatus,
    setSaveStatus,
    serverAnswersRef,
    unsavedAnswersKey,
    isUnsavedAnswersKeyPending: isEmbedded && isUserPending,
  };
};

export default useStepAnswerSave;
