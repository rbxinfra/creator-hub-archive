import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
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
          disabled={activeStepIndex === 0 || isSaving}
          variant='outlined'
          color='secondary'
          onClick={goToPreviousStep}>
          {translate('Button.Back')}
        </Button>
        {!isLastStep && (
          <Button
            disabled={!isActiveSectionComplete || isSaving}
            variant='contained'
            color='primaryBrand'
            onClick={goToNextStep}>
            {translate('Button.Next')}
          </Button>
        )}
        {isLastStep && (
          <Button
            disabled={!areAllSectionsComplete || isSaving}
            variant='contained'
            color='primaryBrand'
            loading={isSaving}
            onClick={send}>
            {translate('Button.Continue')}
          </Button>
        )}
        <Button
          disabled={isSaving}
          loading={isSaving}
          variant='contained'
          color='secondary'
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
