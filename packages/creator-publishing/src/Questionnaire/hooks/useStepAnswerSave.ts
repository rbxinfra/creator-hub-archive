import { useCallback, useState } from 'react';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../constants/questionnaireConstants';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer } from '../interfaces/types';
import { useSaveAnswers } from '../utils/queries';
import useQuestionnaireToast from './useQuestionnaireToast';
import useSerializedSave from './useSerializedSave';

interface UseStepAnswerSaveOptions {
  universeId: number;
  questionnaireId: string | undefined;
  pendingAnswers: ValidatedAnswer[];
  isEmbedded: boolean;
  onBusyChange?: (isBusy: boolean) => void;
}

const useStepAnswerSave = ({
  universeId,
  questionnaireId,
  pendingAnswers,
  isEmbedded,
  onBusyChange,
}: UseStepAnswerSaveOptions) => {
  const { showToastUserError } = useQuestionnaireToast();
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | null>(null);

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
        networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
        return false;
      }
    },
    [questionnaireId, showToastUserError, saveAnswers],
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
      setSaveStatus(didSave ? 'saved' : 'unsaved');
      return didSave;
    },
    [persistAnswers],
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

  return { handleSave, isAutosaving, saveStatus, setSaveStatus };
};

export default useStepAnswerSave;
