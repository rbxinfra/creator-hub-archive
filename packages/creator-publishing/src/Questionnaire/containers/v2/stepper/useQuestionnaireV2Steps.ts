import { useMemo } from 'react';
import type { TStepperStep, TStepperStepState } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import type { DeepValidatedQuestionnaire } from '../../../interfaces/types';
import { getQuestionnaireV2StepKeys, type TQuestionnaireV2StepKey } from './questionnaireV2Steps';

interface UseQuestionnaireV2StepsOptions {
  isEmbedded: boolean;
  hasGameDetailsStep: boolean;
  /** The main questionnaire; App type is its own step only when it has one section. */
  questionnaire: DeepValidatedQuestionnaire | null | undefined;
  isOverEighteenQuestionnaire: boolean;
  /** Falls back to the first step when null or not one of the steps. */
  selectedStepKey: TQuestionnaireV2StepKey | null;
}

const getEmbeddedStepState = (index: number, activeIndex: number): TStepperStepState => {
  if (index < activeIndex) {
    return 'complete';
  }
  return index === activeIndex ? 'current' : 'upcoming';
};

/** The V2 questionnaire's steps and the stepper's items for them. */
const useQuestionnaireV2Steps = ({
  isEmbedded,
  hasGameDetailsStep,
  questionnaire,
  isOverEighteenQuestionnaire,
  selectedStepKey,
}: UseQuestionnaireV2StepsOptions) => {
  const { translate, translateWithNamespace } = useTranslation();
  const hasAppTypeStep = (questionnaire?.sections?.length ?? 0) === 1;
  const stepKeys = useMemo(
    () => getQuestionnaireV2StepKeys({ hasAppTypeStep, hasGameDetailsStep }),
    [hasAppTypeStep, hasGameDetailsStep],
  );
  const activeStepKey =
    selectedStepKey !== null && stepKeys.includes(selectedStepKey) ? selectedStepKey : stepKeys[0];
  const activeStepIndex = stepKeys.indexOf(activeStepKey);
  const mainQuestionsLabel = isOverEighteenQuestionnaire
    ? translate('Stepper.IARCQuestions')
    : translate('Stepper.ContentQuestions');
  const steps: TStepperStep[] = useMemo(() => {
    const labels: Record<Exclude<TQuestionnaireV2StepKey, 'gameDetails'>, string> = {
      appType: translate('Stepper.AppType'),
      contentQuestions: mainQuestionsLabel,
      robloxQuestions: translate('Stepper.RobloxQuestions'),
      preview: translate('Stepper.Preview'),
    };
    return stepKeys.map((key, index) => ({
      id: key,
      label:
        key === 'gameDetails'
          ? translateWithNamespace(TranslationNamespace.Publishing, 'Heading.GameDetails')
          : labels[key],
      // Explicit states make completed steps clickable in `QuestionnaireSectionSteps`.
      ...(isEmbedded ? { state: getEmbeddedStepState(index, activeStepIndex) } : {}),
    }));
  }, [
    activeStepIndex,
    isEmbedded,
    mainQuestionsLabel,
    stepKeys,
    translate,
    translateWithNamespace,
  ]);

  return { stepKeys, activeStepKey, activeStepIndex, steps };
};

export default useQuestionnaireV2Steps;
