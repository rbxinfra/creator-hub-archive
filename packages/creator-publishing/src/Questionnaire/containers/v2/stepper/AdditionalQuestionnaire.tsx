import type { FunctionComponent } from 'react';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import QuestionnaireAccordions from '../../../components/QuestionnaireAccordions';
import PageLoading from '../../../components/shared/PageLoading';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { QuestionnaireTelemetryProvider } from '../../../contexts/QuestionnaireTelemetryContext';
import useFailedSaveRetry from '../../../hooks/useFailedSaveRetry';
import useLoadFailure from '../../../hooks/useLoadFailure';
import useQuestionnaireTelemetry from '../../../hooks/useQuestionnaireTelemetry';
import useQuestionnaireToast from '../../../hooks/useQuestionnaireToast';
import useStepAnswerSave from '../../../hooks/useStepAnswerSave';
import networkRequestManager from '../../../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer, QuestionnaireResponseErrors } from '../../../interfaces/types';
import getViolatedSectionIds from '../../../utils/getViolatedSectionIds';
import isSectionComplete from '../../../utils/isSectionComplete';
import {
  useLatestQuestionnaireId,
  useAdditionalQuestionnaire,
  useAdditionalQuestionnaireAnswers,
  useSubmitAnswersV2,
} from '../../../utils/queries';
import { readUnsavedAnswers, storeUnsavedAnswers } from '../../../utils/unsavedAnswersStorage';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

interface AdditionalQuestionnaireProps {
  attemptId: string;
  entryPoint: string;
  universeId: number;
  onComplete: (questionnaireId: string) => void;
  /** `true` as a save or the submit starts, `false` as it settles; calls can overlap. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Called when the step's content, not its loading or failure view, shows. */
  onContentShown?: () => void;
  onBack: () => void;
  onCancel: () => void;
  onViolation?: (isViolating: boolean, violatedIds?: Set<string>) => void;
  onActiveSectionChange?: (sectionId: string | null) => void;
  actionBarContainer?: HTMLElement | null;
  layout?: TQuestionnaireStepperLayout;
  telemetryParameters?: Readonly<Record<string, string>>;
}

const noop = () => {};
// Fails offline rather than pausing, so the footer can say so; Studio's client already does.
const EMBEDDED_MUTATION_OPTIONS = { networkMode: 'always' } as const;

// The questionnaire is unavailable (409) until the main submission registers, so retry briefly.
const UNAVAILABLE_RETRY_DELAY_MS = 1000;
const UNAVAILABLE_MAX_RETRIES = 3;

const AdditionalQuestionnaire: FunctionComponent<AdditionalQuestionnaireProps> = ({
  attemptId,
  entryPoint,
  universeId,
  onComplete,
  onBusyChange,
  onContentShown,
  onBack,
  onCancel,
  onViolation,
  onActiveSectionChange,
  actionBarContainer,
  layout = 'Page',
  telemetryParameters,
}) => {
  const isEmbedded = layout === 'Embedded';
  const { locale } = useLocalization();
  const { translate } = useTranslation();
  const { showToastUserError } = useQuestionnaireToast();
  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAnswers, setPendingAnswers] = useState<ValidatedAnswer[]>([]);
  const [violatedSectionIds, setViolatedSectionIds] = useState<Set<string>>(new Set());

  const { data: questionnaireIdData } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;

  const {
    data: questionnaireData,
    isLoading: isQuestionnaireLoading,
    isFetching: isQuestionnaireFetching,
    isError: isQuestionnaireError,
    refetch: refetchQuestionnaire,
  } = useAdditionalQuestionnaire(questionnaireId, universeId, locale);
  const additionalQuestionnaireId = questionnaireData?.id;
  const telemetry = useQuestionnaireTelemetry({
    attemptId,
    entryPoint,
    locale,
    questionnaireId: additionalQuestionnaireId,
    universeId,
    parameters: telemetryParameters,
  });

  const {
    data: savedAnswersData,
    isLoading: isSavedAnswersLoading,
    isFetching: isSavedAnswersFetching,
    isError: isSavedAnswersError,
    refetch: refetchSavedAnswers,
  } = useAdditionalQuestionnaireAnswers(questionnaireId, universeId);

  const [unavailableRetryCount, setUnavailableRetryCount] = useState(0);
  const isUnavailable = questionnaireData === null && !isQuestionnaireFetching;
  // Show a failure rather than a blank form that would autosave over the draft.
  const hasQuestionnaireLoadFailure = useLoadFailure(
    isQuestionnaireError || (isUnavailable && unavailableRetryCount >= UNAVAILABLE_MAX_RETRIES),
    !!questionnaireData,
  );
  const hasAnswersLoadFailure = useLoadFailure(isSavedAnswersError, savedAnswersData !== undefined);
  useEffect(() => {
    if (
      !isEmbedded ||
      !isUnavailable ||
      unavailableRetryCount >= UNAVAILABLE_MAX_RETRIES ||
      hasQuestionnaireLoadFailure
    ) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      setUnavailableRetryCount((count) => count + 1);
      void refetchQuestionnaire();
    }, UNAVAILABLE_RETRY_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [
    hasQuestionnaireLoadFailure,
    isEmbedded,
    isUnavailable,
    refetchQuestionnaire,
    unavailableRetryCount,
  ]);

  const mutationOptions = isEmbedded ? EMBEDDED_MUTATION_OPTIONS : undefined;
  const {
    handleSave,
    isAutosaving,
    saveStatus,
    setSaveStatus,
    serverAnswersRef,
    unsavedAnswersKey,
    isUnsavedAnswersKeyPending,
  } = useStepAnswerSave({
    universeId,
    questionnaireId: additionalQuestionnaireId,
    pendingAnswers,
    isEmbedded,
    onBusyChange,
    mutationOptions,
  });
  const isSaving = isAutosaving || isSubmitting;
  const { mutateAsync: submitAnswers } = useSubmitAnswersV2(universeId, mutationOptions);

  const setAnswers = useCallback(
    (questionId: string, answers: ValidatedAnswer[]) => {
      setPendingAnswers(answers);
      setSaveStatus('unsaved');
      if (errors[questionId]) {
        const { [questionId]: _, ...errorsCopy } = errors;
        setErrors(errorsCopy);
      }
    },
    [errors, setSaveStatus],
  );

  const { footerSaveStatus, retrySave } = useFailedSaveRetry(saveStatus, isSaving, handleSave);

  useEffect(() => {
    if (saveStatus !== null || !savedAnswersData) {
      return;
    }
    // Embedded waits for the mount's refetch, so stale cached answers can't misjudge a kept copy,
    // and for the questionnaire and creator, whose ids key it.
    if (
      isEmbedded &&
      (isSavedAnswersFetching || !additionalQuestionnaireId || isUnsavedAnswersKeyPending)
    ) {
      return;
    }
    serverAnswersRef.current = savedAnswersData;
    const unsavedAnswers =
      isEmbedded && unsavedAnswersKey
        ? readUnsavedAnswers(unsavedAnswersKey, savedAnswersData)
        : null;
    // oxlint-disable-next-line react/set-state-in-effect -- initializing editable answers from the server response
    setPendingAnswers(unsavedAnswers ?? savedAnswersData);
    if (unsavedAnswers) {
      setSaveStatus('unsaved');
      void handleSave(unsavedAnswers);
    }
  }, [
    additionalQuestionnaireId,
    handleSave,
    isEmbedded,
    isSavedAnswersFetching,
    isUnsavedAnswersKeyPending,
    saveStatus,
    savedAnswersData,
    serverAnswersRef,
    setSaveStatus,
    unsavedAnswersKey,
  ]);

  const handleSubmit = useCallback(async () => {
    if (!additionalQuestionnaireId) {
      showToastUserError(
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
      );
      return;
    }

    try {
      setIsSubmitting(true);
      onBusyChange?.(true);
      const response = await submitAnswers({
        questionnaireId: additionalQuestionnaireId,
        answers: pendingAnswers,
      });

      if (response.isValid === false) {
        telemetry.onStepSubmitted?.('validation_failed');
        const failedQuestionIds = (response.failures ?? [])
          .map((f) => f.questionId)
          .filter((id): id is string => !!id);
        const violated = getViolatedSectionIds(
          questionnaireData?.sections ?? [],
          failedQuestionIds,
        );
        setViolatedSectionIds(violated);
        onViolation?.(true, violated);
        return;
      }

      telemetry.onStepSubmitted?.('succeeded');
      if (isEmbedded && unsavedAnswersKey) {
        storeUnsavedAnswers(unsavedAnswersKey, null);
      }
      onComplete(additionalQuestionnaireId);
    } catch (e) {
      telemetry.onStepSubmitted?.('error');
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      setIsSubmitting(false);
      onBusyChange?.(false);
    }
  }, [
    additionalQuestionnaireId,
    showToastUserError,
    submitAnswers,
    pendingAnswers,
    telemetry,
    isEmbedded,
    unsavedAnswersKey,
    onComplete,
    onBusyChange,
    questionnaireData,
    onViolation,
  ]);

  const isAdditionalQuestionnaireComplete = useMemo(() => {
    if (!questionnaireData) {
      return false;
    }
    return questionnaireData.sections.every((section) =>
      isSectionComplete(section, pendingAnswers),
    );
  }, [questionnaireData, pendingAnswers]);

  const completedSectionsCount = useMemo(() => {
    if (!questionnaireData) {
      return 0;
    }
    return questionnaireData.sections.filter((section) =>
      isSectionComplete(section, pendingAnswers),
    ).length;
  }, [questionnaireData, pendingAnswers]);

  const totalSectionsCount = questionnaireData?.sections.length ?? 0;

  const handleRetryLoad = useCallback(() => {
    if (!questionnaireData) {
      void refetchQuestionnaire();
    }
    if (hasAnswersLoadFailure) {
      void refetchSavedAnswers();
    }
  }, [hasAnswersLoadFailure, questionnaireData, refetchQuestionnaire, refetchSavedAnswers]);

  const isWaitingForSavedAnswers =
    isSavedAnswersLoading ||
    (saveStatus === null && (isSavedAnswersFetching || isUnsavedAnswersKeyPending));
  const isLoadingStep = isQuestionnaireLoading || isWaitingForSavedAnswers || !questionnaireData;
  const hasLoadFailure = hasQuestionnaireLoadFailure || hasAnswersLoadFailure;
  const isContentShown = !isLoadingStep && !(isEmbedded && hasLoadFailure);
  useEffect(() => {
    if (isContentShown) {
      onContentShown?.();
    }
  }, [isContentShown, onContentShown]);

  if (isEmbedded && (hasLoadFailure || isLoadingStep)) {
    return (
      <StepLoadFallback
        hasFailed={hasLoadFailure}
        isRetrying={isQuestionnaireFetching || isSavedAnswersFetching}
        failureReason={hasQuestionnaireLoadFailure ? 'questionnaireLoad' : 'answersLoad'}
        onRetry={handleRetryLoad}
        onCancel={onCancel}
        failureFooter={{ saveStatus: 'saved' }}
        loadingFooter={{ onBack }}
        actionBarContainer={actionBarContainer}
      />
    );
  }
  if (isLoadingStep) {
    return <PageLoading />;
  }

  return (
    // The submit sends the answers as they were, so they can't change until it settles.
    <div className='flex flex-col gap-xxlarge width-full' inert={isEmbedded && isSubmitting}>
      <QuestionnaireTelemetryProvider value={telemetry}>
        <QuestionnaireAccordions
          questionnaire={questionnaireData}
          answers={pendingAnswers}
          errors={errors}
          isSaving={isSaving}
          setAnswers={setAnswers}
          omitActionBar
          send={noop}
          save={handleSave}
          goToLanding={noop}
          onExpandedSectionChange={onActiveSectionChange}
          violatedSectionIds={violatedSectionIds}
          hideSectionsCompleted={isEmbedded}
          isEmbedded={isEmbedded}
        />
      </QuestionnaireTelemetryProvider>
      <StepActionBarPortal container={actionBarContainer}>
        {isEmbedded ? (
          <QuestionnaireStepFooter
            onCancel={onCancel}
            onBack={onBack}
            // Leaving mid-save would let a revisit load stale answers and save alongside this step.
            isBackDisabled={isAutosaving}
            progress={{ completed: completedSectionsCount, total: totalSectionsCount }}
            saveStatus={footerSaveStatus}
            onRetrySave={retrySave}
            primaryAction={{
              label: translate('Button.Continue'),
              onClick: handleSubmit,
              isDisabled: !isAdditionalQuestionnaireComplete || isSaving,
              isLoading: isSaving,
            }}
          />
        ) : (
          <div className='flex justify-between items-center gap-medium padding-top-medium'>
            <div className='flex items-center gap-medium'>
              <Button variant='Utility' size='Medium' onClick={onCancel}>
                {translate('Button.Cancel')}
              </Button>
              {isSaving && (
                <span className='text-body-small content-muted'>
                  {translate('Progress.Saving')}
                </span>
              )}
              {!isSaving && saveStatus === 'saved' && (
                <span className='flex items-center gap-xsmall text-body-small content-muted'>
                  <Icon name='icon-regular-check' size='Small' />
                  <span>{translate('Label.Saved')}</span>
                </span>
              )}
              {!isSaving && saveStatus === 'unsaved' && (
                <span className='text-body-small content-muted'>
                  {translate('Label.UnsavedChanges')}
                </span>
              )}
            </div>
            <div className='flex gap-small'>
              <Button variant='Utility' size='Medium' onClick={onBack}>
                {translate('Button.Back')}
              </Button>
              <Button
                variant='Emphasis'
                size='Medium'
                onClick={handleSubmit}
                isDisabled={!isAdditionalQuestionnaireComplete || isSaving}
                isLoading={isSaving}>
                {translate('Button.Continue')}
              </Button>
            </div>
          </div>
        )}
      </StepActionBarPortal>
    </div>
  );
};

export default withTranslation(AdditionalQuestionnaire, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
