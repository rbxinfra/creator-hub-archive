import type { FunctionComponent } from 'react';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import QuestionnaireAccordions from '../../../components/QuestionnaireAccordions';
import PageLoading from '../../../components/shared/PageLoading';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { QuestionnaireTelemetryProvider } from '../../../contexts/QuestionnaireTelemetryContext';
import useQuestionnaireTelemetry from '../../../hooks/useQuestionnaireTelemetry';
import useQuestionnaireToast from '../../../hooks/useQuestionnaireToast';
import networkRequestManager from '../../../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer, QuestionnaireResponseErrors } from '../../../interfaces/types';
import getViolatedSectionIds from '../../../utils/getViolatedSectionIds';
import isSectionComplete from '../../../utils/isSectionComplete';
import {
  useLatestQuestionnaireId,
  useAdditionalQuestionnaire,
  useAdditionalQuestionnaireAnswers,
  useSaveAnswers,
  useSubmitAnswersV2,
} from '../../../utils/queries';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

interface AdditionalQuestionnaireProps {
  attemptId: string;
  entryPoint: string;
  universeId: number;
  onComplete: (questionnaireId: string) => void;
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
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | null>(null);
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
  useEffect(() => {
    if (!isEmbedded || !isUnavailable || unavailableRetryCount >= UNAVAILABLE_MAX_RETRIES) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      setUnavailableRetryCount((count) => count + 1);
      void refetchQuestionnaire();
    }, UNAVAILABLE_RETRY_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [isEmbedded, isUnavailable, refetchQuestionnaire, unavailableRetryCount]);

  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const { mutateAsync: submitAnswers } = useSubmitAnswersV2(universeId);

  useEffect(() => {
    if (saveStatus !== null) {
      return;
    }
    if (savedAnswersData) {
      // oxlint-disable-next-line react/set-state-in-effect -- initializing editable answers from the server response
      setPendingAnswers(savedAnswersData);
    }
  }, [savedAnswersData, saveStatus]);

  const setAnswers = useCallback(
    (questionId: string, answers: ValidatedAnswer[]) => {
      setPendingAnswers(answers);
      setSaveStatus('unsaved');
      if (errors[questionId]) {
        const { [questionId]: _, ...errorsCopy } = errors;
        setErrors(errorsCopy);
      }
    },
    [errors],
  );

  const handleSave = useCallback(
    async (answersToSave?: ValidatedAnswer[]): Promise<boolean> => {
      if (!additionalQuestionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
        );
        return false;
      }

      try {
        setIsSaving(true);
        await saveAnswers({
          questionnaireId: additionalQuestionnaireId,
          answers: answersToSave ?? pendingAnswers,
        });
        setSaveStatus('saved');
        return true;
      } catch (e) {
        networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [additionalQuestionnaireId, showToastUserError, saveAnswers, pendingAnswers],
  );

  const handleSubmit = useCallback(async () => {
    if (!additionalQuestionnaireId) {
      showToastUserError(
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
      );
      return;
    }

    try {
      setIsSaving(true);
      onBusyChange?.(true);
      const response = await submitAnswers({
        questionnaireId: additionalQuestionnaireId,
        answers: pendingAnswers,
      });

      if (response.isValid === false) {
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

      onComplete(additionalQuestionnaireId);
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      setIsSaving(false);
      onBusyChange?.(false);
    }
  }, [
    additionalQuestionnaireId,
    showToastUserError,
    submitAnswers,
    pendingAnswers,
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
    setUnavailableRetryCount(0);
    if (!questionnaireData) {
      void refetchQuestionnaire();
    }
    if (isSavedAnswersError) {
      void refetchSavedAnswers();
    }
  }, [isSavedAnswersError, questionnaireData, refetchQuestionnaire, refetchSavedAnswers]);

  const isWaitingForSavedAnswers =
    isSavedAnswersLoading || (saveStatus === null && isSavedAnswersFetching);
  const isLoadingStep = isQuestionnaireLoading || isWaitingForSavedAnswers || !questionnaireData;
  // Show a failure rather than a blank form that would autosave over the draft.
  const hasLoadFailure =
    (isQuestionnaireError && !questionnaireData) ||
    (isUnavailable && unavailableRetryCount >= UNAVAILABLE_MAX_RETRIES) ||
    (isSavedAnswersError && savedAnswersData === undefined);
  const isContentShown = !isLoadingStep && !(isEmbedded && hasLoadFailure);
  useEffect(() => {
    if (isContentShown) {
      onContentShown?.();
    }
  }, [isContentShown, onContentShown]);

  if (isEmbedded && (hasLoadFailure || isLoadingStep)) {
    return (
      <StepLoadFallback
        isLoading={!hasLoadFailure || isQuestionnaireFetching || isSavedAnswersFetching}
        onRetry={handleRetryLoad}
        onBack={onBack}
        onCancel={onCancel}
        actionBarContainer={actionBarContainer}
      />
    );
  }
  if (isLoadingStep) {
    return <PageLoading />;
  }

  const sectionsCompletedText = translate('Progress.SectionsCompleted', {
    completed: completedSectionsCount.toString(),
    total: totalSectionsCount.toString(),
  });

  return (
    <div className='flex flex-col gap-xxlarge width-full'>
      {/* The string can be missing; an empty span would still add a gap. */}
      {!isEmbedded && sectionsCompletedText !== '' && <span>{sectionsCompletedText}</span>}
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
        />
      </QuestionnaireTelemetryProvider>
      <StepActionBarPortal container={actionBarContainer}>
        {isEmbedded ? (
          <QuestionnaireStepFooter
            onCancel={onCancel}
            onBack={onBack}
            progress={{ completed: completedSectionsCount, total: totalSectionsCount }}
            saveStatus={isSaving ? 'saving' : saveStatus}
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
