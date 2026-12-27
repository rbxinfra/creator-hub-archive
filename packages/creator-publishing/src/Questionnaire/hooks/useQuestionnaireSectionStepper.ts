import { useCallback, useMemo, useRef, useState } from 'react';
import type { TStepperStep } from '@rbx/foundation-ui';
import type { DeepValidateSection, ValidatedAnswer } from '../interfaces/types';
import findNextSectionAfterComplete from '../utils/findNextSectionAfterComplete';
import isSectionComplete from '../utils/isSectionComplete';
import {
  buildUpdatedAnswers,
  shouldAutoAdvanceAfterAnswer,
} from '../utils/questionnaireAnswerUpdate';

export interface UseQuestionnaireSectionStepperParams {
  sections: DeepValidateSection[];
  answers: ValidatedAnswer[];
  setAnswers: (questionId: string, answers: ValidatedAnswer[]) => void;
  save: (answers?: ValidatedAnswer[]) => Promise<boolean>;
  /** Opens on this step instead of the first incomplete one. */
  initialStepIndex?: number;
}

export interface QuestionnaireSectionStepperNavigation {
  steps: TStepperStep[];
  activeStepIndex: number;
  activeSection: DeepValidateSection | undefined;
  sectionsCount: number;
  completedSectionsCount: number;
  isFirstStep: boolean;
  isLastStep: boolean;
  isActiveSectionComplete: boolean;
  areAllSectionsComplete: boolean;
  goToPreviousStep: VoidFunction;
  goToNextStep: () => Promise<void>;
  goToStep: (index: number) => void;
  updateAnswer: (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => void;
}

type TPendingSave = {
  answers: ValidatedAnswer[];
  answerRevision: number;
  rollbackStepIndex: number;
  resolveCallbacks: Array<(didSave: boolean) => void>;
};

const useQuestionnaireSectionStepper = ({
  sections,
  answers,
  setAnswers,
  save,
  initialStepIndex,
}: UseQuestionnaireSectionStepperParams): QuestionnaireSectionStepperNavigation => {
  const sectionsCount = sections.length;
  const answerRevisionRef = useRef(0);
  const savedAnswerRevisionRef = useRef(0);
  const pendingSaveRef = useRef<TPendingSave | null>(null);
  const isProcessingSavesRef = useRef(false);

  const takePendingSave = useCallback((): TPendingSave | null => {
    const pendingSave = pendingSaveRef.current;
    pendingSaveRef.current = null;
    return pendingSave;
  }, []);

  const [activeStep, setActiveStep] = useState(() => {
    if (!sections.length) {
      return 0;
    }
    if (initialStepIndex !== undefined) {
      return initialStepIndex;
    }
    const firstIncompleteIndex = sections.findIndex(
      (section) => !isSectionComplete(section, answers),
    );
    if (firstIncompleteIndex >= 0) {
      return firstIncompleteIndex;
    }
    return sections.length - 1;
  });

  // Clamp the active step if the questionnaire's sections change out from under us.
  const clampedStep = Math.min(activeStep, Math.max(sectionsCount - 1, 0));
  const activeSection = sections[clampedStep];
  const isLastStep = clampedStep === sectionsCount - 1;
  const isActiveSectionComplete = activeSection ? isSectionComplete(activeSection, answers) : false;

  const { steps, completedSectionsCount } = useMemo(() => {
    const completion = sections.map((section) => isSectionComplete(section, answers));
    const nextSteps: TStepperStep[] = sections.map((section, index) => ({
      id: section.id,
      label: section.name,
      state: index === clampedStep ? 'current' : completion[index] ? 'complete' : 'upcoming',
    }));
    return {
      steps: nextSteps,
      completedSectionsCount: completion.filter(Boolean).length,
    };
  }, [sections, answers, clampedStep]);

  const onSectionComplete = useCallback(
    (newAnswers: ValidatedAnswer[]) => {
      const nextSection = findNextSectionAfterComplete({
        sections,
        currentIndex: clampedStep,
        answers: newAnswers,
      });

      if (nextSection) {
        const nextIndex = sections.findIndex((section) => section.id === nextSection.id);
        if (nextIndex >= 0) {
          setActiveStep(nextIndex);
        }
        return;
      }

      if (clampedStep < sectionsCount - 1) {
        setActiveStep((step) => Math.min(step + 1, sectionsCount - 1));
      }
    },
    [clampedStep, sections, sectionsCount],
  );

  const processPendingSaves = useCallback(async () => {
    if (isProcessingSavesRef.current) {
      return;
    }

    isProcessingSavesRef.current = true;
    try {
      while (pendingSaveRef.current) {
        const pendingSave = takePendingSave();
        if (!pendingSave) {
          continue;
        }
        let didSave = false;
        try {
          didSave = await save(pendingSave.answers);
        } catch {
          // Treat a rejected save like an unsuccessful save so queued callers still settle and the
          // creator can retry from the first section whose answers were not persisted.
        }

        if (!didSave) {
          // Do not turn later edits into an automatic retry. Keep all local answers, discard their
          // queued writes, and return to the first section whose snapshot was not persisted.
          const queuedSave = takePendingSave();
          pendingSave.resolveCallbacks.forEach((resolve) => resolve(false));
          queuedSave?.resolveCallbacks.forEach((resolve) => resolve(false));
          setActiveStep(pendingSave.rollbackStepIndex);
          return;
        }

        savedAnswerRevisionRef.current = pendingSave.answerRevision;
        pendingSave.resolveCallbacks.forEach((resolve) => resolve(true));
      }
    } finally {
      isProcessingSavesRef.current = false;
    }
  }, [save, takePendingSave]);

  const queueSave = useCallback(
    (
      answersToSave: ValidatedAnswer[],
      answerRevision: number,
      rollbackStepIndex: number,
    ): Promise<boolean> =>
      new Promise((resolve) => {
        const pendingSave = pendingSaveRef.current;
        // Each write contains the complete answer snapshot, so only the newest pending snapshot
        // needs to run after the active request. Preserve the earliest rollback target.
        pendingSaveRef.current = pendingSave
          ? {
              answers: answersToSave,
              answerRevision,
              rollbackStepIndex: pendingSave.rollbackStepIndex,
              resolveCallbacks: [...pendingSave.resolveCallbacks, resolve],
            }
          : {
              answers: answersToSave,
              answerRevision,
              rollbackStepIndex,
              resolveCallbacks: [resolve],
            };
        void processPendingSaves();
      }),
    [processPendingSaves],
  );

  const updateAnswer = useCallback(
    (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => {
      const section = sections[clampedStep];
      const newAnswers = buildUpdatedAnswers(answers, questionId, value, unusedChildrenQuestionIds);
      const shouldAutoAdvance = shouldAutoAdvanceAfterAnswer({
        section,
        priorAnswers: answers,
        newAnswers,
        questionId,
      });
      const answerRevision = answerRevisionRef.current + 1;
      answerRevisionRef.current = answerRevision;

      setAnswers(questionId, newAnswers);
      if (shouldAutoAdvance) {
        onSectionComplete(newAnswers);
      }
      void queueSave(newAnswers, answerRevision, clampedStep);
    },
    [answers, clampedStep, onSectionComplete, queueSave, sections, setAnswers],
  );

  const goToPreviousStep = useCallback(() => {
    setActiveStep((step) => Math.max(step - 1, 0));
  }, []);

  const goToNextStep = useCallback(async () => {
    const answerRevision = answerRevisionRef.current;

    if (savedAnswerRevisionRef.current !== answerRevision) {
      const didSave = await queueSave(answers, answerRevision, clampedStep);
      if (!didSave) {
        return;
      }
      if (answerRevisionRef.current !== answerRevision) {
        return;
      }
    }

    setActiveStep((step) => Math.min(step + 1, Math.max(sectionsCount - 1, 0)));
  }, [answers, clampedStep, queueSave, sectionsCount]);

  const goToStep = useCallback(
    (index: number) => {
      setActiveStep(Math.min(Math.max(index, 0), Math.max(sectionsCount - 1, 0)));
    },
    [sectionsCount],
  );

  return {
    steps,
    activeStepIndex: clampedStep,
    activeSection,
    sectionsCount,
    completedSectionsCount,
    isFirstStep: clampedStep === 0,
    isLastStep,
    isActiveSectionComplete,
    areAllSectionsComplete: sectionsCount > 0 && completedSectionsCount === sectionsCount,
    goToPreviousStep,
    goToNextStep,
    goToStep,
    updateAnswer,
  };
};

export default useQuestionnaireSectionStepper;
