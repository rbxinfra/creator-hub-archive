import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Link } from '@rbx/foundation-ui';
import {
  useLocalization,
  useTranslation,
  useTranslationWithNamespace,
  withTranslation,
} from '@rbx/intl';
import type {
  TExperienceGenre,
  TExperienceSubgenre,
} from '../../Publishing/game-details/experienceGenres';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import { getSelectedMaturity, IncreaseMaturityOptions } from '../components/IncreaseMaturity';
import QuestionnaireContentHeader from '../components/QuestionnaireContentHeader';
import QuestionnaireProgress from '../components/QuestionnaireProgress';
import QuestionnaireSectionStepperBody from '../components/QuestionnaireSectionStepperBody';
import QuestionnaireSectionSteps from '../components/QuestionnaireSectionSteps';
import PageLoading from '../components/shared/PageLoading';
import QuestionnaireSubmissionState from '../components/SubmissionState';
import {
  CONTENT_MATURITY_TRANSLATION_KEYS,
  QUESTIONNAIRE_TRANSLATION_KEYS,
} from '../constants/questionnaireConstants';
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
  useDetailedGuidelines,
  useLatestQuestionnaireId,
  useLatestSubmission,
  useQuestionnaire,
  useSaveAnswers,
  useSaveCreatorOverrides,
  useSubmitAnswers,
  useValidateAnswers,
} from '../utils/queries';
import PublishingQuestionnairePreview from './PublishingQuestionnairePreview';

/** The experience's saved game details, which the V2 Game details step starts from. */
export type TPublishingQuestionnaireGameDetails = {
  rootPlaceId: number;
  name: string;
  description: string;
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
  isGenreLocked?: boolean;
  genreLockExpirationTime?: Date;
  /** Called when Continue starts writing changed fields. */
  onSaveStarted?: VoidFunction;
  /** Called once those writes settle. */
  onSaveCompleted?: (status: TPublishingOperationStatus) => void;
};

export interface TPublishingQuestionnaireProps {
  universeId: number;
  /** Leaves without submitting from the first step; shows loading until the host finishes. */
  onBack: () => void | Promise<void>;
  /** Cancels without submitting; shows loading until the host finishes. */
  onCancel: () => void | Promise<void>;
  /** Controls preview copy; the host owns age verification and publication. */
  canSkipAgeVerification: boolean;
  entryPoint?: string;
  /**
   * Answers were submitted successfully. The host owns the next step; the submit button stays
   * loading until a returned promise settles.
   */
  onSubmitted: () => void | Promise<void>;
  /**
   * `Dialog` fits a host dialog that owns the title and close affordance: actions lead the footer
   * and there is no cancel link. `Standalone` (default) is the full-view Studio layout.
   */
  variant?: 'Dialog' | 'Standalone';
  /**
   * Reports whether answers are saving or submitting, or the questionnaire is exiting, so a host
   * dialog can keep itself open until the operation settles.
   */
  onBusyChange?: (isBusy: boolean) => void;
  /**
   * `Publish` (default) labels the preview's submit as publishing. `Submit` is for hosts that only
   * save the rating, so the preview drops its publish copy.
   */
  submitAction?: 'Publish' | 'Submit';
  /** Adds a Game details step before the questions in the V2 questionnaire. V1 ignores it. */
  gameDetails?: TPublishingQuestionnaireGameDetails;
  /** V2 reports its heading while its steps show, else `null`, so a dialog shows one title. */
  onHeadingChange?: (heading: string | null) => void;
  /** Hosts pass it to `QuestionnaireHostProvider` so a dialog widens for V2's guidance panel. */
  onGuidancePanelOpenChange?: (isOpen: boolean) => void;
  /**
   * Offers a moderator's proposed answers before the V2 steps, read once on mount. V1 ignores it.
   */
  enableProposedIarcQuestionnaire?: boolean;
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
  isDialog: boolean;
  /** Hides the dialog intro, whose copy asks the creator to complete the questionnaire to publish. */
  isSubmitOnly: boolean;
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
  isDialog,
  isSubmitOnly,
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

  const backButton = (
    <Button variant='Standard' size='Small' className='shrink-0' onClick={handleBack}>
      {translate('Button.Back')}
    </Button>
  );
  const nextButton = isLastStep ? (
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
  );

  return (
    <div
      className={`flex height-full width-full flex-col [box-sizing:border-box] gap-large ${
        isDialog ? '' : 'padding-large [.studio-webview_&]:padding-none'
      }`}>
      {isDialog && isSubmitOnly ? null : (
        <div className='flex shrink-0 flex-col [.studio-webview_&]:padding-x-xxlarge'>
          {isDialog ? (
            <span className='text-body-medium content-default'>
              {translate('Description.ContentQuestionnaire')}
            </span>
          ) : (
            <QuestionnaireContentHeader />
          )}
        </div>
      )}

      {/* In a dialog, the stepper stays fixed above the scrolling questions. */}
      {isDialog ? (
        <div className='shrink-0'>
          <QuestionnaireSectionSteps navigation={navigation} />
        </div>
      ) : null}

      {/* In a Creator Hub dialog, match the page's thin grey scrollbar (`useScrollStyles`). */}
      <div
        className={`[flex-grow:1] [min-height:0] [overflow-y:auto] ${
          isDialog ? '[scrollbar-width:thin] [scrollbar-color:grey_transparent]' : ''
        }`}>
        {/* In a dialog, keep the content clear of the scrollbar. */}
        <div
          className={`flex flex-col gap-medium [.studio-webview_&]:padding-x-xxlarge ${
            isDialog ? 'padding-right-medium' : ''
          }`}>
          <QuestionnaireTelemetryProvider value={telemetry}>
            <QuestionnaireSectionStepperBody
              navigation={navigation}
              answers={answers}
              errors={errors}
              showCompletionSummary={false}
              isStepperHidden={isDialog}
            />
          </QuestionnaireTelemetryProvider>
        </div>
      </div>

      {isDialog ? (
        <div className='flex shrink-0 gap-small items-center'>
          {nextButton}
          {backButton}
          <span className='text-body-small content-muted margin-left-auto'>{progressLabel}</span>
        </div>
      ) : (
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
          {backButton}
          {nextButton}
        </div>
      )}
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
  variant = 'Standalone',
  onBusyChange,
  submitAction = 'Publish',
}) => {
  const isDialog = variant === 'Dialog';
  const { showToastError } = useQuestionnaireToast();
  const { translateWithNamespace } = useTranslation();
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);

  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSaving, setIsSavingState] = useState(false);
  const [editedAnswers, setEditedAnswers] = useState<ValidatedAnswer[] | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isLeaving, setIsLeavingState] = useState(false);

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Busy is reported from the handlers that change it, so a host dialog never lags behind.
  const busy = useRef({ isSaving: false, isLeaving: false });
  const reportBusy = useCallback(
    (next: Partial<typeof busy.current>) => {
      busy.current = { ...busy.current, ...next };
      onBusyChange?.(busy.current.isSaving || busy.current.isLeaving);
    },
    [onBusyChange],
  );
  const setIsSaving = useCallback(
    (value: boolean) => {
      setIsSavingState(value);
      reportBusy({ isSaving: value });
    },
    [reportBusy],
  );
  const setIsLeaving = useCallback(
    (value: boolean) => {
      setIsLeavingState(value);
      reportBusy({ isLeaving: value });
    },
    [reportBusy],
  );
  // An unmount mid-operation (e.g. after a successful submit) skips the handlers' resets.
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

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

  // Rating-only hosts review an existing submission first, like the standalone questionnaire's
  // landing page, and Restart opens the questions.
  const isSubmitOnly = submitAction === 'Submit';
  const [hasRestarted, setHasRestarted] = useState(false);
  const { data: submissionData, isPending: isSubmissionPending } = useLatestSubmission(universeId, {
    enabled: isSubmitOnly,
  });
  // `QuestionnaireProgress` reads these guidelines without a loading state of its own.
  const { data: guidelines, isPending: isGuidelinesPending } = useDetailedGuidelines(universeId, {
    enabled: isSubmitOnly,
  });
  const creatorOverrides = guidelines?.creatorOverrides ?? null;
  // The selection while choosing a preferred maturity in place of the legacy nested dialog, which
  // can't take input over this one; `null` while reviewing the submission.
  const [increasedMaturity, setIncreasedMaturity] = useState<string | null>(null);
  const { mutateAsync: saveCreatorOverrides } = useSaveCreatorOverrides(universeId);
  const handleIncreaseMaturity = useCallback(
    () => setIncreasedMaturity(getSelectedMaturity(creatorOverrides)),
    [creatorOverrides],
  );
  const handleCancelIncreaseMaturity = useCallback(() => setIncreasedMaturity(null), []);
  const hasSubmission = submissionData?.submission != null;
  const hasDraftAnswers = (answersData?.length ?? 0) > 0;
  const isReviewingSubmission = isSubmitOnly && hasSubmission && !hasDraftAnswers && !hasRestarted;
  const handleRestart = useCallback(() => setHasRestarted(true), []);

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
    (questionnaireId !== undefined && isQuestionnairePending) ||
    (isSubmitOnly && (isSubmissionPending || isGuidelinesPending));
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

  const handleSaveIncreasedMaturity = useCallback(async () => {
    if (increasedMaturity === null) {
      return;
    }
    setIsSaving(true);
    try {
      // Resolves once the guidelines refetch, so the summary returns with the new label.
      await saveCreatorOverrides(Number(increasedMaturity));
      if (isMounted.current) {
        setIncreasedMaturity(null);
      }
    } catch (error) {
      showNetworkError(error);
    } finally {
      setIsSaving(false);
    }
  }, [increasedMaturity, saveCreatorOverrides, setIsSaving, showNetworkError]);
  const handleSubmitIncreasedMaturity = useCallback(() => {
    void handleSaveIncreasedMaturity();
  }, [handleSaveIncreasedMaturity]);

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
      setIsSaving,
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
    setIsSaving,
  ]);

  const handleSubmit = useCallback(async () => {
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
      // Keep the submit button loading while the host publishes, so it navigates only once. The
      // host's next screen confirms success, so a toast here would only interrupt the wait.
      await onSubmitted();
    } catch (e) {
      showNetworkError(e);
    } finally {
      if (isMounted.current) {
        setIsSaving(false);
      }
    }
  }, [
    completeAttempt,
    getLatestQuestionnaireId,
    onSubmitted,
    pendingAnswers,
    questionnaireId,
    showToastError,
    showNetworkError,
    translate,
    submitAnswers,
    setIsSaving,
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
    [isLeaving, setIsLeaving, showNetworkError],
  );
  const handleBack = useCallback(() => handleExit(onBack), [handleExit, onBack]);
  const handleCancel = useCallback(() => handleExit(onCancel), [handleExit, onCancel]);

  if (isInitialDataLoading || isLeaving) {
    return <PageLoading />;
  }

  if (shouldShowLoadFailure) {
    const loadFailureBackButton = (
      <Button size='Small' variant='Standard' onClick={handleBack}>
        {translate('Button.Back')}
      </Button>
    );
    const refreshButton = (
      <Button
        size='Small'
        variant='Emphasis'
        isLoading={isRetryingLoad}
        isDisabled={isRetryingLoad}
        onClick={handleRetryLoad}>
        {translateWithNamespace('CreatorDashboard.Publishing', 'Action.Refresh')}
      </Button>
    );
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
        {isDialog ? (
          <div className='flex shrink-0 gap-small padding-top-large'>
            {refreshButton}
            {loadFailureBackButton}
          </div>
        ) : (
          <div className='flex shrink-0 justify-between gap-small padding-x-xxlarge padding-top-large'>
            {loadFailureBackButton}
            {refreshButton}
          </div>
        )}
      </div>
    );
  }

  if (isReviewingSubmission && increasedMaturity !== null) {
    return (
      <div className='flex height-full min-height-0 flex-col gap-large'>
        <div
          className={`[flex-grow:1] [min-height:0] [overflow-y:auto] ${
            isDialog ? '[scrollbar-width:thin] [scrollbar-color:grey_transparent]' : ''
          }`}>
          <IncreaseMaturityOptions
            creatorOverrides={creatorOverrides}
            selected={increasedMaturity}
            onSelectionChange={setIncreasedMaturity}
            isDisabled={isSaving}
          />
        </div>
        <div className='flex shrink-0 gap-small'>
          <Button
            variant='Emphasis'
            size='Small'
            className='shrink-0'
            isLoading={isSaving}
            isDisabled={isSaving}
            onClick={handleSubmitIncreasedMaturity}>
            {translate('Button.Submit')}
          </Button>
          <Button
            variant='Standard'
            size='Small'
            className='shrink-0'
            isDisabled={isSaving}
            onClick={handleCancelIncreaseMaturity}>
            {translate('Button.Cancel')}
          </Button>
        </div>
      </div>
    );
  }

  if (isReviewingSubmission) {
    const isCurrentVersion = submissionData?.questionnaireId === questionnaireId;
    const restartKeys = isCurrentVersion
      ? CONTENT_MATURITY_TRANSLATION_KEYS.SUBMITTED_NEW_VERSION
      : CONTENT_MATURITY_TRANSLATION_KEYS.SUBMITTED_OLD_VERSION;
    return (
      <div className='flex height-full min-height-0 flex-col gap-large'>
        {/* In a Creator Hub dialog, match the page's thin grey scrollbar (`useScrollStyles`). */}
        <div
          className={`[flex-grow:1] [min-height:0] [overflow-y:auto] ${
            isDialog ? '[scrollbar-width:thin] [scrollbar-color:grey_transparent]' : ''
          }`}>
          <QuestionnaireProgress
            onClick={handleRestart}
            universeId={universeId}
            progressState='submitted'
            submissionState={
              isCurrentVersion
                ? QuestionnaireSubmissionState.SubmittedCurrentVersion
                : QuestionnaireSubmissionState.SubmittedOldVersion
            }
            isContentMaturityEnabled
            isIncreaseMaturityEnabled
            isActionHidden={isDialog}
            onIncreaseMaturity={handleIncreaseMaturity}
          />
        </div>
        {isDialog ? (
          <div className='flex shrink-0 gap-small'>
            <Button variant='Emphasis' size='Small' className='shrink-0' onClick={handleRestart}>
              {translate(restartKeys.buttonKey)}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  if (isPreviewing) {
    return (
      <PublishingQuestionnairePreview
        universeId={universeId}
        questionnaireId={questionnaireId}
        answers={pendingAnswers}
        onBack={goToQuestionnaire}
        onPublish={handlePublishClick}
        isPublishing={isSaving}
        canSkipAgeVerification={canSkipAgeVerification}
        isContentMaturityEnabled
        isIncreaseMaturityEnabled={false}
        variant={variant}
        submitAction={submitAction}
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
      isDialog={isDialog}
      isSubmitOnly={isSubmitOnly}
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
