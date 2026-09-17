import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Button } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import QuestionnaireSectionStepperBody from '../components/QuestionnaireSectionStepperBody';
import FailureView from '../components/shared/FailureView';
import PageLoading from '../components/shared/PageLoading';
import { TranslationNamespace } from '../constants/translationNamespaces';
import type { QuestionnaireTelemetryContextValue } from '../contexts/QuestionnaireTelemetryContext';
import { QuestionnaireTelemetryProvider } from '../contexts/QuestionnaireTelemetryContext';
import useQuestionnaireAttemptTiming from '../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireSectionStepper from '../hooks/useQuestionnaireSectionStepper';
import useQuestionnaireTelemetry from '../hooks/useQuestionnaireTelemetry';
import type {
  DeepValidatedQuestionnaire,
  QuestionnaireResponseErrors,
  ValidatedAnswer,
} from '../interfaces/types';
import convertToRobloxLocale from '../utils/localizationHelper';
import {
  useAnswers,
  useLatestQuestionnaireId,
  useQuestionnaire,
  useSaveAnswers,
  useSubmitAnswers,
  useValidateAnswers,
} from '../utils/queries';
import QuestionnaireStudioPreview from './QuestionnaireStudioPreview';

const STUDIO_WEB_VIEW_FRAME = 'height-[560px] max-width-[640px]';

interface QuestionnaireStudioContainerProps {
  universeId: number;
  /** Leaves the questionnaire without submitting — the footer Back on the first step and the load-failure retry. */
  onBack: VoidFunction;
  /** A submission succeeded; the host tears the surface down (closes the Studio WebView). */
  onPublishSuccess: VoidFunction;
}

type TStudioContentQuestionnaireProps = {
  questionnaire: DeepValidatedQuestionnaire;
  answers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  isSaving: boolean;
  setAnswers: (questionId: string, answers: ValidatedAnswer[]) => void;
  save: (answers?: ValidatedAnswer[]) => Promise<boolean>;
  onPreview: VoidFunction;
  onExit: VoidFunction;
  telemetry: QuestionnaireTelemetryContextValue;
};

const StudioContentQuestionnaire: FunctionComponent<TStudioContentQuestionnaireProps> = ({
  questionnaire,
  answers,
  errors,
  isSaving,
  setAnswers,
  save,
  onPreview,
  onExit,
  telemetry,
}) => {
  const { translate } = useTranslation();
  const navigation = useQuestionnaireSectionStepper({
    sections: questionnaire.sections,
    answers,
    setAnswers,
    save,
  });
  const {
    isFirstStep,
    isLastStep,
    isActiveSectionComplete,
    areAllSectionsComplete,
    completedSectionsCount,
    sectionsCount,
    goToPreviousStep,
    goToNextStep,
  } = navigation;

  const handleBack = useCallback(() => {
    if (isFirstStep) {
      onExit();
      return;
    }
    goToPreviousStep();
  }, [isFirstStep, onExit, goToPreviousStep]);

  const progressLabel = translate('Label.SectionsCompleted', {
    completed: completedSectionsCount.toString(),
    total: sectionsCount.toString(),
  });

  return (
    <div
      className={`flex ${STUDIO_WEB_VIEW_FRAME} flex-col [box-sizing:border-box] gap-large padding-large`}>
      <div className='flex flex-col gap-xsmall'>
        <span className='text-title-large content-emphasis'>
          {translate('Heading.ContentQuestionnaire')}
        </span>
        <span className='text-body-medium content-default'>
          {translate('Description.ContentQuestionnaire')}
        </span>
      </div>

      <div className='[flex-grow:1] [min-height:0] [overflow-y:auto]'>
        <div className='flex flex-col gap-medium'>
          <QuestionnaireTelemetryProvider value={telemetry}>
            <QuestionnaireSectionStepperBody
              navigation={navigation}
              answers={answers}
              errors={errors}
              showCompletionSummary={false}
            />
          </QuestionnaireTelemetryProvider>
        </div>
      </div>

      <div className='flex gap-large [align-items:center] [justify-content:flex-end]'>
        <span className='text-body-small content-muted [margin-right:auto]'>{progressLabel}</span>
        <Button variant='Standard' size='Small' onClick={handleBack}>
          {translate('Button.Back')}
        </Button>
        {isLastStep ? (
          <Button
            variant='Emphasis'
            size='Small'
            isDisabled={!areAllSectionsComplete || isSaving}
            onClick={onPreview}>
            {translate('Button.PreviewRating')}
          </Button>
        ) : (
          <Button
            variant='Emphasis'
            size='Small'
            isDisabled={!isActiveSectionComplete || isSaving}
            onClick={goToNextStep}>
            {translate('Button.Continue')}
          </Button>
        )}
      </div>
    </div>
  );
};

const QuestionnaireStudioContainer: FunctionComponent<QuestionnaireStudioContainerProps> = ({
  universeId,
  onBack,
  onPublishSuccess,
}) => {
  const router = useRouter();
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);

  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [editedAnswers, setEditedAnswers] = useState<ValidatedAnswer[] | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const isSubmittingRef = useRef(false);

  const explicitEntryPoint =
    typeof router.query.entryPoint === 'string' ? router.query.entryPoint : undefined;

  const {
    data: questionnaireIdData,
    refetch: refetchQuestionnaireId,
    isLoading: isLatestQuestionnaireIdLoading,
    isError: isLatestQuestionnaireIdError,
  } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;

  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
  });

  const {
    data: questionnaireData,
    isLoading: isQuestionnaireLoading,
    isError: isQuestionnaireError,
  } = useQuestionnaire(questionnaireId, localeCode);
  const {
    data: answersData,
    isLoading: isAnswerLoading,
    isError: isAnswerError,
  } = useAnswers(universeId);

  const pendingAnswers = useMemo(
    () => editedAnswers ?? answersData ?? [],
    [editedAnswers, answersData],
  );

  const { mutateAsync: submitAnswers } = useSubmitAnswers(universeId);
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const { mutateAsync: validateAnswers } = useValidateAnswers();

  const getLatestQuestionnaireId = useCallback(async () => {
    const results = await refetchQuestionnaireId();
    return results.data?.questionnaireId;
  }, [refetchQuestionnaireId]);

  const isInitialDataLoading =
    isLatestQuestionnaireIdLoading || isAnswerLoading || isQuestionnaireLoading;
  const hasLoadError = isLatestQuestionnaireIdError || isAnswerError || isQuestionnaireError;
  const isAttemptActive = !isInitialDataLoading && questionnaireData != null;
  useQuestionnaireAttemptTiming(universeId, questionnaireId, isAttemptActive);

  const telemetry = useQuestionnaireTelemetry({
    attemptId,
    entryPoint,
    locale,
    questionnaireId,
    universeId,
  });

  const hasStartedRef = useRef(false);
  useEffect(() => {
    if (hasStartedRef.current || !questionnaireId) {
      return;
    }
    hasStartedRef.current = true;
    startAttempt();
  }, [questionnaireId, startAttempt]);

  const setAnswers = useCallback((questionId: string, nextAnswers: ValidatedAnswer[]) => {
    setEditedAnswers(nextAnswers);
    setErrors((prev) => {
      if (!prev[questionId]) {
        return prev;
      }
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }, []);

  const attemptSave = useCallback(
    async (answersToSave?: ValidatedAnswer[]): Promise<boolean> => {
      const currQuestionnaireId = await getLatestQuestionnaireId();
      if (currQuestionnaireId !== questionnaireId) {
        return false;
      }
      if (!questionnaireId) {
        return false;
      }

      try {
        setIsSaving(true);
        await saveAnswers({ questionnaireId, answers: answersToSave ?? pendingAnswers });
        return true;
      } catch {
        // TODO: surface save failures once questionnaire error states are designed.
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [getLatestQuestionnaireId, questionnaireId, saveAnswers, pendingAnswers],
  );

  const handleShowPreview = useCallback(async () => {
    if (!questionnaireId) {
      return;
    }

    try {
      setIsSaving(true);
      const validationResult = await validateAnswers({ questionnaireId, answers: pendingAnswers });
      if (validationResult?.isValid !== true) {
        if (validationResult?.failures != null) {
          const responseErrors: QuestionnaireResponseErrors = {};
          validationResult.failures.forEach((failure) => {
            if (failure.questionId != null) {
              responseErrors[failure.questionId] = true;
            }
          });
          setErrors(responseErrors);
        }
        return;
      }
      setIsPreviewing(true);
    } catch {
      // TODO: surface validation failures once questionnaire error states are designed.
    } finally {
      setIsSaving(false);
    }
  }, [questionnaireId, validateAnswers, pendingAnswers]);

  const handleSubmit = useCallback(async () => {
    // Guard against a second click landing during the submit round-trip (the button's loading
    // state lags a render behind), which would otherwise fire submitAnswers/completeAttempt/
    // onPublishSuccess twice and produce duplicate completion events and close timers.
    if (isSubmittingRef.current) {
      return;
    }
    isSubmittingRef.current = true;
    setIsSaving(true);

    try {
      const currQuestionnaireId = await getLatestQuestionnaireId();
      if (currQuestionnaireId !== questionnaireId || !questionnaireId) {
        return;
      }

      await submitAnswers({ questionnaireId, answers: pendingAnswers });
      completeAttempt();
      setIsPublished(true);
      onPublishSuccess();
    } catch {
      // TODO: surface submit failures once questionnaire error states are designed.
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }, [
    getLatestQuestionnaireId,
    questionnaireId,
    submitAnswers,
    pendingAnswers,
    completeAttempt,
    onPublishSuccess,
  ]);

  const goToQuestionnaire = useCallback(() => {
    setIsPreviewing(false);
  }, []);

  const handlePreviewClick = useCallback(() => {
    void handleShowPreview();
  }, [handleShowPreview]);

  const handlePublishClick = useCallback(() => {
    void handleSubmit();
  }, [handleSubmit]);

  if (isInitialDataLoading || isPublished) {
    return <PageLoading />;
  }

  if (hasLoadError || !questionnaireData || !questionnaireId) {
    return (
      <FailureView
        message={translate('Message.PleaseTryAgain')}
        buttonText={translate('Button.Back')}
        onReload={onBack}
      />
    );
  }

  if (isPreviewing) {
    return (
      <QuestionnaireStudioPreview
        universeId={universeId}
        questionnaireId={questionnaireId}
        answers={pendingAnswers}
        onBack={goToQuestionnaire}
        onPublish={handlePublishClick}
        isPublishing={isSaving}
        isContentMaturityEnabled
        isIncreaseMaturityEnabled={false}
      />
    );
  }

  return (
    <StudioContentQuestionnaire
      questionnaire={questionnaireData}
      answers={pendingAnswers}
      errors={errors}
      isSaving={isSaving}
      setAnswers={setAnswers}
      save={attemptSave}
      onPreview={handlePreviewClick}
      onExit={onBack}
      telemetry={telemetry}
    />
  );
};

export default withTranslation(QuestionnaireStudioContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  TranslationNamespace.Controls,
  TranslationNamespace.CommonUIControls,
]);
