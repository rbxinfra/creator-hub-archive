import { useCallback, useMemo, useState } from 'react';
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
  goToNextStep: VoidFunction;
  goToStep: (index: number) => void;
  updateAnswer: (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => void;
}

const useQuestionnaireSectionStepper = ({
  sections,
  answers,
  setAnswers,
  save,
}: UseQuestionnaireSectionStepperParams): QuestionnaireSectionStepperNavigation => {
  const sectionsCount = sections.length;

  const [activeStep, setActiveStep] = useState(() => {
    if (!sections.length) {
      return 0;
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

  const updateAnswer = useCallback(
    (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => {
      const section = sections[clampedStep];
      const newAnswers = buildUpdatedAnswers(answers, questionId, value, unusedChildrenQuestionIds);

      setAnswers(questionId, newAnswers);
      void save(newAnswers);

      if (
        shouldAutoAdvanceAfterAnswer({
          section,
          priorAnswers: answers,
          newAnswers,
          questionId,
        })
      ) {
        onSectionComplete(newAnswers);
      }
    },
    [answers, clampedStep, onSectionComplete, save, sections, setAnswers],
  );

  const goToPreviousStep = useCallback(() => {
    setActiveStep((step) => Math.max(step - 1, 0));
  }, []);

  const goToNextStep = useCallback(() => {
    setActiveStep((step) => Math.min(step + 1, Math.max(sectionsCount - 1, 0)));
  }, [sectionsCount]);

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
