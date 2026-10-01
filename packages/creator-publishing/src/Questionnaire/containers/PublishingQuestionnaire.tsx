import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Link } from '@rbx/foundation-ui';
import {
  useLocalization,
  useTranslation,
  useTranslationWithNamespace,
  withTranslation,
} from '@rbx/intl';
import QuestionnaireContentHeader from '../components/QuestionnaireContentHeader';
import QuestionnaireSectionStepperBody from '../components/QuestionnaireSectionStepperBody';
import PageLoading from '../components/shared/PageLoading';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../constants/questionnaireConstants';
import { TranslationNamespace } from '../constants/translationNamespaces';
import type { QuestionnaireTelemetryContextValue } from '../contexts/QuestionnaireTelemetryContext';
import { QuestionnaireTelemetryProvider } from '../contexts/QuestionnaireTelemetryContext';
import useQuestionnaireAttemptTiming from '../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireSectionStepper from '../hooks/useQuestionnaireSectionStepper';
import useQuestionnaireTelemetry from '../hooks/useQuestionnaireTelemetry';
import useQuestionnaireToast from '../hooks/useQuestionnaireToast';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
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

export interface TPublishingQuestionnaireProps {
  universeId: number;
  /** Leaves without submitting from the first step; shows loading until the host finishes. */
  onBack: () => void | Promise<void>;
  /** Cancels without submitting; shows loading until the host finishes. */
  onCancel: () => void | Promise<void>;
  /** Controls preview copy; the host owns age verification and publication. */
  canSkipAgeVerification: boolean;
  entryPoint?: string;
  /** Answers were submitted successfully. The host owns the next step. */
  onSubmitted: VoidFunction;
}

type TContentQuestionnaireProps = {
  questionnaire: DeepValidatedQuestionnaire;
  answers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  isSaving: boolean;
  setAnswers: (questionId: string, answers: ValidatedAnswer[]) => void;
  save: (answers?: ValidatedAnswer[]) => Promise<boolean>;
  onPreview: VoidFunction;
  onExit: VoidFunction;
  onCancel: VoidFunction;
  telemetry: QuestionnaireTelemetryContextValue;
};

const ContentQuestionnaire: FunctionComponent<TContentQuestionnaireProps> = ({
  questionnaire,
  answers,
  errors,
  isSaving,
  setAnswers,
  save,
  onPreview,
  onExit,
  onCancel,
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

  const linkDividerCharacter = '•';

  return (
    <div className='flex height-full width-full flex-col [box-sizing:border-box] gap-large padding-large [.studio-webview_&]:padding-none'>
      <div className='flex shrink-0 flex-col [.studio-webview_&]:padding-x-xxlarge'>
        <QuestionnaireContentHeader />
      </div>

      <div className='[flex-grow:1] [min-height:0] [overflow-y:auto]'>
        <div className='flex flex-col gap-medium [.studio-webview_&]:padding-x-xxlarge'>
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

      <div className='flex shrink-0 gap-small [align-items:center] [justify-content:flex-end] [.studio-webview_&]:padding-x-xxlarge'>
        <span className='text-body-small content-muted'>{progressLabel}</span>
        <span aria-hidden className='text-body-small content-muted'>
          {linkDividerCharacter}
        </span>
        <Link
          as='button'
          underline='always'
          onClick={onCancel}
          className='text-body-small content-muted [margin-right:auto]'>
          {translate('Button.Cancel')}
        </Link>
        <Button variant='Standard' size='Small' className='shrink-0' onClick={handleBack}>
          {translate('Button.Back')}
        </Button>
        {isLastStep ? (
          <Button
            variant='Emphasis'
            size='Small'
            className='shrink-0'
            isDisabled={!areAllSectionsComplete || isSaving}
            isLoading={isSaving}
            onClick={onPreview}>
            {translate('Button.PreviewRating')}
          </Button>
        ) : (
          <Button
            variant='Emphasis'
            size='Small'
            className='shrink-0'
            isDisabled={!isActiveSectionComplete || isSaving}
            isLoading={isSaving}
            onClick={goToNextStep}>
            {translate('Button.Continue')}
          </Button>
        )}
      </div>
    </div>
  );
};

const QuestionnairePublishingFlow: FunctionComponent<TPublishingQuestionnaireProps> = ({
  universeId,
  onBack,
  onCancel,
  onSubmitted,
  canSkipAgeVerification,
  entryPoint: explicitEntryPoint,
}) => {
  const { showToastSuccess, showToastError } = useQuestionnaireToast();
  const { translateWithNamespace } = useTranslation();
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);

  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [editedAnswers, setEditedAnswers] = useState<ValidatedAnswer[] | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const isSubmittingRef = useRef(false);

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const {
    data: questionnaireIdData,
    refetch: refetchQuestionnaireId,
    isPending: isLatestQuestionnaireIdPending,
    isFetching: isLatestQuestionnaireIdFetching,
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
    refetch: refetchQuestionnaire,
    isPending: isQuestionnairePending,
    isFetching: isQuestionnaireFetching,
  } = useQuestionnaire(questionnaireId, localeCode);
  const {
    data: answersData,
    refetch: refetchAnswers,
    isPending: isAnswerPending,
    isFetching: isAnswerFetching,
  } = useAnswers(universeId);

  const pendingAnswers = useMemo(
    () => editedAnswers ?? answersData ?? [],
    [editedAnswers, answersData],
  );

  const { mutateAsync: submitAnswers } = useSubmitAnswers(universeId);
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const { mutateAsync: validateAnswers } = useValidateAnswers();

  const getLatestQuestionnaireId = useCallback(async () => {
    const results = await refetchQuestionnaireId({ throwOnError: true });
    return results.data?.questionnaireId;
  }, [refetchQuestionnaireId]);

  const isInitialDataLoading =
    isLatestQuestionnaireIdPending ||
    isAnswerPending ||
    (questionnaireId !== undefined && isQuestionnairePending);
  const shouldShowLoadFailure = !questionnaireData || !questionnaireId || answersData === undefined;
  const isRetryingLoad =
    isLatestQuestionnaireIdFetching || isQuestionnaireFetching || isAnswerFetching;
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

  const handleRetryLoad = useCallback(() => {
    void refetchQuestionnaireId();
    void refetchAnswers();
    if (questionnaireId !== undefined) {
      void refetchQuestionnaire();
    }
  }, [questionnaireId, refetchAnswers, refetchQuestionnaire, refetchQuestionnaireId]);

  const showNetworkError = useCallback(
    (error: unknown) =>
      networkRequestManager.handleNetworkRequestFailure(error, (titleKey, messageKey) => {
        showToastError(
          translateWithNamespace(TranslationNamespace.Error, titleKey),
          translateWithNamespace(TranslationNamespace.Error, messageKey),
        );
      }),
    [showToastError, translateWithNamespace],
  );

  const attemptSave = useCallback(
    async (answersToSave?: ValidatedAnswer[]): Promise<boolean> => {
      try {
        setIsSaving(true);
        const currQuestionnaireId = await getLatestQuestionnaireId();
        if (currQuestionnaireId !== questionnaireId) {
          showToastError(
            translate(QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_TITLE),
            translate(QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_MESSAGE),
          );
          return false;
        }
        if (!questionnaireId) {
          showToastError(
            translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE),
            translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE),
          );
          return false;
        }

        await saveAnswers({ questionnaireId, answers: answersToSave ?? pendingAnswers });
        return true;
      } catch (e) {
        showNetworkError(e);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      getLatestQuestionnaireId,
      questionnaireId,
      showToastError,
      showNetworkError,
      translate,
      saveAnswers,
      pendingAnswers,
    ],
  );

  const handleShowPreview = useCallback(async () => {
    if (!questionnaireId) {
      showToastError(
        translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE),
        translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE),
      );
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
          showToastError(
            translate('Title.ValidationFailed'),
            translate('Message.ValidationFailed'),
          );
        }
        return;
      }
      setIsPreviewing(true);
    } catch (e) {
      showNetworkError(e);
    } finally {
      setIsSaving(false);
    }
  }, [
    questionnaireId,
    showToastError,
    showNetworkError,
    translate,
    validateAnswers,
    pendingAnswers,
  ]);

  const handleSubmit = useCallback(async () => {
    // Guard against a second click landing during the submit round-trip (the button's loading
    // state lags a render behind), which would otherwise fire submitAnswers/completeAttempt/
    // onSubmitted twice and produce duplicate completion events and close timers.
    if (isSubmittingRef.current || isSubmitted) {
      return;
    }
    isSubmittingRef.current = true;
    setIsSaving(true);

    try {
      const currQuestionnaireId = await getLatestQuestionnaireId();
      if (currQuestionnaireId !== questionnaireId) {
        showToastError(
          translate(QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_TITLE),
          translate(QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_MESSAGE),
        );
        return;
      }
      if (!questionnaireId) {
        showToastError(
          translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE),
          translate(QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE),
        );
        return;
      }

      if (!isMounted.current) {
        return;
      }
      await submitAnswers({ questionnaireId, answers: pendingAnswers });
      if (!isMounted.current) {
        return;
      }
      completeAttempt();
      showToastSuccess(true);
      setIsSubmitted(true);
      onSubmitted();
    } catch (e) {
      showNetworkError(e);
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }, [
    completeAttempt,
    getLatestQuestionnaireId,
    onSubmitted,
    isSubmitted,
    pendingAnswers,
    questionnaireId,
    showToastSuccess,
    showToastError,
    showNetworkError,
    translate,
    submitAnswers,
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

  const handleExit = useCallback(
    async (onExit: () => void | Promise<void>) => {
      if (isLeaving) {
        return;
      }
      setIsLeaving(true);
      try {
        await onExit();
      } catch (error) {
        showNetworkError(error);
      } finally {
        if (isMounted.current) {
          setIsLeaving(false);
        }
      }
    },
    [isLeaving, showNetworkError],
  );
  const handleBack = useCallback(() => handleExit(onBack), [handleExit, onBack]);
  const handleCancel = useCallback(() => handleExit(onCancel), [handleExit, onCancel]);

  if (isInitialDataLoading || isSubmitted || isLeaving) {
    return <PageLoading />;
  }

  if (shouldShowLoadFailure) {
    return (
      <div className='flex height-full min-height-0 flex-col'>
        <div
          role='alert'
          className='flex grow flex-col items-center justify-center gap-small padding-large text-align-x-center'>
          <h2 className='margin-none text-heading-small content-emphasis'>
            {translateWithNamespace('CreatorDashboard.Publishing', 'Heading.TroubleLoading')}
          </h2>
          <p className='margin-none text-body-medium content-default'>
            {translateWithNamespace('CreatorDashboard.Publishing', 'Description.RefreshToTryAgain')}
          </p>
        </div>
        <div className='flex shrink-0 justify-between gap-small padding-x-xxlarge padding-top-large'>
          <Button size='Small' variant='Standard' onClick={handleBack}>
            {translate('Button.Back')}
          </Button>
          <Button
            size='Small'
            variant='Emphasis'
            isLoading={isRetryingLoad}
            isDisabled={isRetryingLoad}
            onClick={handleRetryLoad}>
            {translateWithNamespace('CreatorDashboard.Publishing', 'Action.Refresh')}
          </Button>
        </div>
      </div>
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
        canSkipAgeVerification={canSkipAgeVerification}
        isContentMaturityEnabled
        isIncreaseMaturityEnabled={false}
      />
    );
  }

  return (
    <ContentQuestionnaire
      questionnaire={questionnaireData}
      answers={pendingAnswers}
      errors={errors}
      isSaving={isSaving}
      setAnswers={setAnswers}
      save={attemptSave}
      onPreview={handlePreviewClick}
      onExit={handleBack}
      onCancel={handleCancel}
      telemetry={telemetry}
    />
  );
};

const TranslatedQuestionnairePublishingFlow = withTranslation(QuestionnairePublishingFlow, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  TranslationNamespace.Controls,
  TranslationNamespace.CommonUIControls,
  'CreatorDashboard.Publishing',
]);

/** A publishing questionnaire with explicit inputs and no route or publication side effects. */
const PublishingQuestionnaire: FunctionComponent<TPublishingQuestionnaireProps> = (props) => (
  <TranslatedQuestionnairePublishingFlow key={props.universeId} {...props} />
);

export default PublishingQuestionnaire;
