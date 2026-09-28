import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Link } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { publishUniversePublicly } from '../../queries/developQueries';
import { getGamesDetailsQueryOptions } from '../../queries/gamesQueries';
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

const STUDIO_WEB_VIEW_FRAME = 'height-full max-width-[640px]';

interface QuestionnaireStudioContainerProps {
  universeId: number;
  /** Leaves the questionnaire without submitting when Back is pressed on the first step. */
  onBack: VoidFunction;
  /** Cancels the questionnaire, returning to the publishing flow's content-rating (restricted-content) question. */
  onCancel: VoidFunction;
  /** A submission succeeded; the host takes the creator on to the rest of the publishing flow. */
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
  onCancel: VoidFunction;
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
    <div
      className={`flex ${STUDIO_WEB_VIEW_FRAME} flex-col [box-sizing:border-box] gap-large padding-large [.studio-webview_&]:padding-none`}>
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
        <Button variant='Standard' size='Small' onClick={handleBack}>
          {translate('Button.Back')}
        </Button>
        {isLastStep ? (
          <Button
            variant='Emphasis'
            size='Small'
            isDisabled={!areAllSectionsComplete || isSaving}
            isLoading={isSaving}
            onClick={onPreview}>
            {translate('Button.PreviewRating')}
          </Button>
        ) : (
          <Button
            variant='Emphasis'
            size='Small'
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

const QuestionnaireStudioContainer: FunctionComponent<QuestionnaireStudioContainerProps> = ({
  universeId,
  onBack,
  onCancel,
  onPublishSuccess,
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToastSuccess, showToastUserError } = useQuestionnaireToast();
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
  // Publishing passes down its age-verification gate, so the preview asks creators who still owe
  // facial age estimation to continue to it instead of ending the publish here.
  const canSkipAgeVerification = router.query.canSkipAgeVerification !== 'false';

  const {
    data: questionnaireIdData,
    refetch: refetchQuestionnaireId,
    isPending: isLatestQuestionnaireIdPending,
    error: questionnaireIdError,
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
    isPending: isQuestionnairePending,
    error: questionnaireError,
  } = useQuestionnaire(questionnaireId, localeCode);
  const {
    data: answersData,
    isPending: isAnswerPending,
    error: answersError,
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
  const loadError = questionnaireIdError ?? questionnaireError ?? answersError;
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
      try {
        setIsSaving(true);
        const currQuestionnaireId = await getLatestQuestionnaireId();
        if (currQuestionnaireId !== questionnaireId) {
          showToastUserError(
            QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_TITLE,
            QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_MESSAGE,
          );
          return false;
        }
        if (!questionnaireId) {
          showToastUserError(
            QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
            QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
          );
          return false;
        }

        await saveAnswers({ questionnaireId, answers: answersToSave ?? pendingAnswers });
        return true;
      } catch (e) {
        networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [getLatestQuestionnaireId, questionnaireId, showToastUserError, saveAnswers, pendingAnswers],
  );

  const handleShowPreview = useCallback(async () => {
    if (!questionnaireId) {
      showToastUserError(
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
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
          showToastUserError('Title.ValidationFailed', 'Message.ValidationFailed');
        }
        return;
      }
      setIsPreviewing(true);
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      setIsSaving(false);
    }
  }, [questionnaireId, showToastUserError, validateAnswers, pendingAnswers]);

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
      if (currQuestionnaireId !== questionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_MESSAGE,
        );
        return;
      }
      if (!questionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
        );
        return;
      }

      await submitAnswers({ questionnaireId, answers: pendingAnswers });
      if (canSkipAgeVerification) {
        const gamesDetails = await queryClient.fetchQuery(
          getGamesDetailsQueryOptions([universeId]),
        );
        const rootPlaceId = gamesDetails?.data?.[0]?.rootPlaceId;
        if (rootPlaceId === undefined) {
          throw new Error('Failed to publish universe');
        }
        await publishUniversePublicly(queryClient, universeId, rootPlaceId);
      }
      completeAttempt();
      showToastSuccess(true);
      setIsPublished(true);
      onPublishSuccess();
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }, [
    canSkipAgeVerification,
    completeAttempt,
    getLatestQuestionnaireId,
    onPublishSuccess,
    pendingAnswers,
    queryClient,
    questionnaireId,
    showToastSuccess,
    showToastUserError,
    submitAnswers,
    universeId,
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

  if (shouldShowLoadFailure) {
    throw loadError instanceof Error
      ? loadError
      : new Error('Failed to load the Studio questionnaire.', { cause: loadError });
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
    <StudioContentQuestionnaire
      questionnaire={questionnaireData}
      answers={pendingAnswers}
      errors={errors}
      isSaving={isSaving}
      setAnswers={setAnswers}
      save={attemptSave}
      onPreview={handlePreviewClick}
      onExit={onBack}
      onCancel={onCancel}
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
