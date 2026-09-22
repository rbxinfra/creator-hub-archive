import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../constants/translationNamespaces';
import useQuestionnaireSectionStepper from '../hooks/useQuestionnaireSectionStepper';
import type {
  DeepValidatedQuestionnaire,
  QuestionnaireResponseErrors,
  ValidatedAnswer,
} from '../interfaces/types';
import QuestionnaireContentHeader from './QuestionnaireContentHeader';
import QuestionnaireSectionStepperBody from './QuestionnaireSectionStepperBody';

type TQuestionnaireSectionStepperProps = {
  questionnaire: DeepValidatedQuestionnaire;
  answers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  isSaving: boolean;
  setAnswers: (questionId: string, answers: ValidatedAnswer[]) => void;
  send: VoidFunction;
  save: (answers?: ValidatedAnswer[]) => Promise<boolean>;
  goToLanding: VoidFunction;
};

const QuestionnaireSectionStepper: FunctionComponent<TQuestionnaireSectionStepperProps> = ({
  questionnaire,
  answers,
  errors,
  isSaving,
  setAnswers,
  send,
  save,
  goToLanding,
}) => {
  const { translate } = useTranslation();
  const queryClient = useQueryClient();
  const { sections } = questionnaire;
  const navigation = useQuestionnaireSectionStepper({ sections, answers, setAnswers, save });
  const {
    activeStepIndex,
    activeSection,
    sectionsCount,
    isLastStep,
    isActiveSectionComplete,
    areAllSectionsComplete,
    goToPreviousStep,
    goToNextStep,
  } = navigation;

  const onSaveDraft = useCallback(async () => {
    // Await both of the following to make sure landing is updated before actually going there.
    await save();
    // Used to ensure the Landing text is updated to say there's a New Submission Not Completed.
    await queryClient.invalidateQueries({ queryKey: ['experienceQuestionnaire'] });
    goToLanding();
  }, [goToLanding, queryClient, save]);

  if (!sectionsCount || !activeSection) {
    return null;
  }

  return (
    <>
      <QuestionnaireContentHeader />
      <QuestionnaireSectionStepperBody
        navigation={navigation}
        answers={answers}
        errors={errors}
        introDescription={sections[0]?.description}
        showCompletionSummary={false}
      />
      <div className='flex gap-small'>
        <Button
          isDisabled={activeStepIndex === 0 || isSaving}
          variant='Utility'
          size='Medium'
          onClick={goToPreviousStep}>
          {translate('Button.Back')}
        </Button>
        {!isLastStep && (
          <Button
            isDisabled={!isActiveSectionComplete || isSaving}
            variant='Emphasis'
            size='Medium'
            onClick={goToNextStep}>
            {translate('Button.Next')}
          </Button>
        )}
        {isLastStep && (
          <Button
            isDisabled={!areAllSectionsComplete || isSaving}
            variant='Emphasis'
            size='Medium'
            isLoading={isSaving}
            onClick={send}>
            {translate('Button.Continue')}
          </Button>
        )}
        <Button
          isDisabled={isSaving}
          isLoading={isSaving}
          variant='Standard'
          size='Medium'
          onClick={onSaveDraft}>
          {translate('Action.SaveDraft')}
        </Button>
      </div>
    </>
  );
};

export default withTranslation(QuestionnaireSectionStepper, [
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.CommonUIControls,
  TranslationNamespace.Controls,
  TranslationNamespace.Navigation,
]);
