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
import QuestionnaireContentHeader, {
  QuestionnaireContentHeaderDescriptionGap,
} from './QuestionnaireContentHeader';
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
  initialStepIndex?: number;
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
  initialStepIndex,
}) => {
  const { translate } = useTranslation();
  const queryClient = useQueryClient();
  const { sections } = questionnaire;
  const navigation = useQuestionnaireSectionStepper({
    sections,
    answers,
    setAnswers,
    save,
    initialStepIndex,
  });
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

  const onCancel = useCallback(async () => {
    await save();
    await queryClient.invalidateQueries({ queryKey: ['experienceQuestionnaire'] });
    goToLanding();
  }, [goToLanding, queryClient, save]);

  if (!sectionsCount || !activeSection) {
    return null;
  }

  return (
    <>
      <div className='flex flex-col gap-small padding-top-small'>
        <QuestionnaireContentHeader
          descriptionGap={QuestionnaireContentHeaderDescriptionGap.Large}
        />
        <QuestionnaireSectionStepperBody
          navigation={navigation}
          answers={answers}
          errors={errors}
          introDescription={sections[0]?.description}
          showCompletionSummary={false}
        />
      </div>
      <div className='flex gap-small'>
        {!isLastStep && (
          <Button
            isDisabled={!isActiveSectionComplete || isSaving}
            isLoading={isSaving}
            variant='Emphasis'
            size='Medium'
            onClick={goToNextStep}>
            {translate('Button.Continue')}
          </Button>
        )}
        {isLastStep && (
          <Button
            isDisabled={!areAllSectionsComplete || isSaving}
            variant='Emphasis'
            size='Medium'
            isLoading={isSaving}
            onClick={send}>
            {translate('Button.PreviewRating')}
          </Button>
        )}
        <Button
          isDisabled={activeStepIndex === 0}
          variant='Standard'
          size='Medium'
          onClick={goToPreviousStep}>
          {translate('Button.Back')}
        </Button>
        <Button
          isDisabled={isSaving}
          isLoading={isSaving}
          variant='Standard'
          size='Medium'
          onClick={onCancel}>
          {translate('Button.Cancel')}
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
