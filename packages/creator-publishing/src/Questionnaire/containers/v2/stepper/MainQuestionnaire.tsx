import type { FunctionComponent } from 'react';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import type { Question, Section } from '../../../clients/experienceQuestionnaire';
import QuestionnaireAccordions from '../../../components/QuestionnaireAccordions';
import PageLoading from '../../../components/shared/PageLoading';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import { QuestionnaireTelemetryProvider } from '../../../contexts/QuestionnaireTelemetryContext';
import useQuestionnaireTelemetry from '../../../hooks/useQuestionnaireTelemetry';
import useQuestionnaireToast from '../../../hooks/useQuestionnaireToast';
import useTimedQuestionnaireView from '../../../hooks/useTimedQuestionnaireView';
import networkRequestManager from '../../../implementations/QuestionnaireNetworkRequestManager';
import type {
  ValidatedAnswer,
  QuestionnaireResponseErrors,
  DeepValidatedQuestionnaire,
} from '../../../interfaces/types';
import getViolatedSectionIds from '../../../utils/getViolatedSectionIds';
import isSectionComplete from '../../../utils/isSectionComplete';
import convertToRobloxLocale from '../../../utils/localizationHelper';
import {
  useLatestQuestionnaireId,
  useQuestionnaire,
  useAnswers,
  useSaveAnswers,
  useSubmitAnswersV2,
} from '../../../utils/queries';
import useQuestionnaireTraverser from '../../../utils/useQuestionnaireTraverser';
import { validateQuestions, validateSections } from '../../../utils/validationHelpers';
import QuestionnaireQuestionContainer from '../../QuestionnaireQuestionContainer';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import type { TQuestionnaireV2MainStepKey } from './questionnaireV2Steps';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

interface MainQuestionnaireProps {
  attemptId: string;
  entryPoint: string;
  universeId: number;
  mainStep: TQuestionnaireV2MainStepKey;
  onNext: () => void;
  onBack: () => void;
  onCancel: () => void;
  onComplete: (questionnaireId: string) => void;
  onBusyChange?: (isBusy: boolean) => void;
  /** Called when the step's content, not its loading or failure view, shows. */
  onContentShown?: () => void;
  onActiveSectionChange?: (sectionId: string | null) => void;
  onViolation?: (isViolating: boolean, violatedIds?: Set<string>) => void;
  actionBarContainer?: HTMLElement | null;
  layout?: TQuestionnaireStepperLayout;
  telemetryParameters?: Readonly<Record<string, string>>;
}

const noop = () => {};

const parseSelectedOptionIds = (value: string): string[] => {
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed === 'string') {
    return [parsed];
  }
  if (Array.isArray(parsed)) {
    return parsed.filter((id): id is string => typeof id === 'string');
  }
  return [];
};

const validateChildSections = (sections: Section[]): DeepValidatedQuestionnaire['sections'] => {
  const validatedSections: DeepValidatedQuestionnaire['sections'] = [];
  sections.forEach((section) => {
    if (section.id && section.name && section.questions) {
      validatedSections.push({
        id: section.id,
        name: section.name,
        description: section.description ?? null,
        questions: validateQuestions(section.questions),
        metadata: section.metadata ?? {},
      });
    }
  });
  return validatedSections;
};

const MainQuestionnaire: FunctionComponent<MainQuestionnaireProps> = ({
  attemptId,
  entryPoint,
  universeId,
  mainStep,
  onNext,
  onBack,
  onCancel,
  onComplete,
  onBusyChange,
  onContentShown,
  onActiveSectionChange,
  onViolation,
  actionBarContainer,
  layout = 'Page',
  telemetryParameters,
}) => {
  const isEmbedded = layout === 'Embedded';
  const { translate } = useTranslation();
  const { showToastUserError } = useQuestionnaireToast();
  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | null>(null);
  const [pendingAnswers, setPendingAnswers] = useState<ValidatedAnswer[]>([]);
  const [violatedSectionIds, setViolatedSectionIds] = useState<Set<string>>(new Set());

  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);
  const { data: questionnaireIdData } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;
  const telemetry = useQuestionnaireTelemetry({
    attemptId,
    entryPoint,
    locale,
    questionnaireId,
    universeId,
    parameters: telemetryParameters,
  });

  const { data: questionnaireData, isLoading: isQuestionnaireLoading } = useQuestionnaire(
    questionnaireId,
    localeCode,
  );

  const {
    data: answersData,
    isLoading: isAnswersLoading,
    isFetching: isAnswersFetching,
    isError: isAnswersError,
    refetch: refetchAnswers,
  } = useAnswers(universeId);
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const { mutateAsync: submitAnswers } = useSubmitAnswersV2(universeId);
  const { traverseQuestionsForQuestionIds, traverseSectionsForQuestionIds } =
    useQuestionnaireTraverser();

  const shouldUseAppTypeQuestion = (questionnaireData?.sections?.length ?? 0) === 1;
  const isStep0 = shouldUseAppTypeQuestion && mainStep === 'appType';
  const isStep1 = mainStep === 'contentQuestions';
  const appTypeQuestion = shouldUseAppTypeQuestion
    ? questionnaireData?.sections?.[0]?.questions?.[0]
    : null;
  const appTypeSectionId = questionnaireData?.sections?.[0]?.id;
  const handleAppTypeSectionView = useCallback(
    (timing: Parameters<NonNullable<typeof telemetry.onSectionViewed>>[1]) => {
      if (appTypeSectionId) {
        telemetry.onSectionViewed?.(appTypeSectionId, timing);
      }
    },
    [appTypeSectionId, telemetry],
  );
  useTimedQuestionnaireView(isStep0 && !!appTypeSectionId, handleAppTypeSectionView);
  const handleAppTypeQuestionView = useCallback(
    (timing: Parameters<NonNullable<typeof telemetry.onQuestionViewed>>[1]) => {
      if (appTypeQuestion) {
        telemetry.onQuestionViewed?.(appTypeQuestion.id, timing);
      }
    },
    [appTypeQuestion, telemetry],
  );
  useTimedQuestionnaireView(isStep0 && !!appTypeQuestion, handleAppTypeQuestionView);

  const appTypeQuestionStripped = useMemo(() => {
    if (!appTypeQuestion || !('options' in appTypeQuestion)) {
      return appTypeQuestion ?? null;
    }
    const options = (
      (
        appTypeQuestion as {
          options?: Array<{ childSections?: unknown; childQuestions?: unknown }>;
        }
      ).options ?? []
    ).map((opt) => ({
      ...opt,
      childSections: [],
      childQuestions: [],
    }));
    return { ...appTypeQuestion, options };
  }, [appTypeQuestion]);

  const selectedAppTypeOptionId = useMemo(() => {
    if (!appTypeQuestion) {
      return null;
    }
    const answer = pendingAnswers.find((a) => a.questionId === appTypeQuestion.id);
    return answer ? (parseSelectedOptionIds(answer.value)[0] ?? null) : null;
  }, [appTypeQuestion, pendingAnswers]);

  const selectedChildSections = useMemo(() => {
    if (!shouldUseAppTypeQuestion || !appTypeQuestion || !('options' in appTypeQuestion)) {
      return null;
    }
    const option = appTypeQuestion.options.find((opt) => opt.id === selectedAppTypeOptionId);
    return option?.childSections ? validateChildSections(option.childSections) : null;
  }, [appTypeQuestion, selectedAppTypeOptionId, shouldUseAppTypeQuestion]);

  const isViolativeAppTypeOption = useCallback(
    (optionId: string | null | undefined) => {
      if (!optionId || !appTypeQuestion || !('options' in appTypeQuestion)) {
        return false;
      }
      const option = appTypeQuestion.options.find((opt) => opt.id === optionId);
      return option?.metadata?.ViolativeOption?.toLowerCase() === 'true';
    },
    [appTypeQuestion],
  );

  const isAppTypeViolative = isViolativeAppTypeOption(selectedAppTypeOptionId);

  const getAppTypeViolation = useCallback(
    (answers: ValidatedAnswer[]): Set<string> | undefined => {
      if (!appTypeQuestion || !appTypeSectionId) {
        return undefined;
      }
      const answer = answers.find((a) => a.questionId === appTypeQuestion.id);
      const optionId = answer ? parseSelectedOptionIds(answer.value)[0] : undefined;
      return isViolativeAppTypeOption(optionId) ? new Set([appTypeSectionId]) : undefined;
    },
    [appTypeQuestion, appTypeSectionId, isViolativeAppTypeOption],
  );

  useEffect(() => {
    if (!isStep0 || saveStatus !== null || !answersData) {
      return;
    }
    const violated = getAppTypeViolation(answersData);
    if (violated) {
      onViolation?.(true, violated);
    }
  }, [isStep0, saveStatus, answersData, getAppTypeViolation, onViolation]);

  const remainingSectionsQuestionnaire: DeepValidatedQuestionnaire | null = useMemo(() => {
    if (!questionnaireData) {
      return null;
    }

    if (!shouldUseAppTypeQuestion) {
      return questionnaireData;
    }

    const fallbackSections = questionnaireData.sections.slice(1);
    const sectionsToUse = selectedChildSections ?? fallbackSections;

    return {
      ...questionnaireData,
      sections: sectionsToUse,
    };
  }, [questionnaireData, selectedChildSections, shouldUseAppTypeQuestion]);

  useEffect(() => {
    if (saveStatus !== null) {
      return;
    }
    if (answersData) {
      // oxlint-disable-next-line react/set-state-in-effect -- initializing editable answers from the server response
      setPendingAnswers(answersData);
    }
  }, [answersData, saveStatus]);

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
      if (!questionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
        );
        return false;
      }

      try {
        setIsSaving(true);
        await saveAnswers({
          questionnaireId,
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
    [questionnaireId, showToastUserError, saveAnswers, pendingAnswers],
  );

  const handleSubmit = useCallback(async () => {
    if (!questionnaireId) {
      showToastUserError(
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
      );
      return;
    }

    try {
      setIsSaving(true);
      onBusyChange?.(true);
      const response = await submitAnswers({ questionnaireId, answers: pendingAnswers });

      if (response.isValid === false) {
        const failedQuestionIds = (response.failures ?? [])
          .map((f) => f.questionId)
          .filter((id): id is string => !!id);
        const violated = getViolatedSectionIds(
          remainingSectionsQuestionnaire?.sections ?? [],
          failedQuestionIds,
        );
        setViolatedSectionIds(violated);
        onViolation?.(true, violated);
        return;
      }

      onComplete(questionnaireId);
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      setIsSaving(false);
      onBusyChange?.(false);
    }
  }, [
    questionnaireId,
    showToastUserError,
    pendingAnswers,
    submitAnswers,
    onComplete,
    onBusyChange,
    remainingSectionsQuestionnaire,
    onViolation,
  ]);

  const handleRetryAnswers = useCallback(() => {
    void refetchAnswers();
  }, [refetchAnswers]);

  const initialQuestion = appTypeQuestion;
  const hasAnsweredInitialQuestion = initialQuestion
    ? pendingAnswers.some((a) => a.questionId === initialQuestion.id)
    : false;

  const isMainQuestionnaireComplete = useMemo(() => {
    if (!remainingSectionsQuestionnaire) {
      return false;
    }
    return remainingSectionsQuestionnaire.sections.every((section) =>
      isSectionComplete(section, pendingAnswers),
    );
  }, [remainingSectionsQuestionnaire, pendingAnswers]);

  const completedSectionsCount = useMemo(() => {
    if (!remainingSectionsQuestionnaire) {
      return 0;
    }
    return remainingSectionsQuestionnaire.sections.filter((section) =>
      isSectionComplete(section, pendingAnswers),
    ).length;
  }, [remainingSectionsQuestionnaire, pendingAnswers]);

  const totalSectionsCount = remainingSectionsQuestionnaire?.sections.length ?? 0;

  const getSaveStatusLabel = () => {
    if (isSaving) {
      return translate('Progress.Saving');
    }
    if (saveStatus === 'saved') {
      return translate('Label.Saved');
    }
    if (saveStatus === 'unsaved') {
      return translate('Label.UnsavedChanges');
    }
    return null;
  };
  const saveStatusLabel = getSaveStatusLabel();

  const actionBarStatus = (
    <div className='flex items-center gap-medium'>
      <Button variant='Utility' size='Medium' onClick={onCancel}>
        {translate('Button.Cancel')}
      </Button>
      {saveStatusLabel && (
        <span className='flex items-center gap-xsmall text-body-small content-muted'>
          {saveStatus === 'saved' && <Icon name='icon-regular-check' size='Small' />}
          <span>{saveStatusLabel}</span>
        </span>
      )}
    </div>
  );

  const isWaitingForAnswers = isAnswersLoading || (saveStatus === null && isAnswersFetching);
  const isLoadingStep =
    isQuestionnaireLoading ||
    isWaitingForAnswers ||
    !questionnaireData ||
    !remainingSectionsQuestionnaire;
  // Without saved answers the form would start blank and autosave over the draft.
  const hasAnswersLoadFailure = answersData === undefined && isAnswersError;
  const isContentShown = !isLoadingStep && !(isEmbedded && hasAnswersLoadFailure);
  useEffect(() => {
    if (isContentShown) {
      onContentShown?.();
    }
  }, [isContentShown, mainStep, onContentShown]);

  if (isEmbedded && (hasAnswersLoadFailure || isLoadingStep)) {
    return (
      <StepLoadFallback
        isLoading={!hasAnswersLoadFailure || isAnswersFetching}
        onRetry={handleRetryAnswers}
        onBack={onBack}
        onCancel={onCancel}
        actionBarContainer={actionBarContainer}
      />
    );
  }
  if (isLoadingStep) {
    return <PageLoading />;
  }

  const footerSaveStatus = isSaving ? 'saving' : saveStatus;
  const appTypeActionBar = isEmbedded ? (
    <StepActionBarPortal container={actionBarContainer}>
      <QuestionnaireStepFooter
        onCancel={onCancel}
        onBack={onBack}
        saveStatus={footerSaveStatus}
        primaryAction={{
          label: translate('Button.Continue'),
          onClick: onNext,
          isDisabled: !hasAnsweredInitialQuestion || isSaving || isAppTypeViolative,
        }}
      />
    </StepActionBarPortal>
  ) : (
    <StepActionBarPortal container={actionBarContainer}>
      <div className='flex justify-between items-center gap-medium padding-top-medium'>
        {actionBarStatus}
        <div className='flex gap-small'>
          <Button
            variant='Emphasis'
            size='Medium'
            onClick={onNext}
            isDisabled={!hasAnsweredInitialQuestion || isSaving || isAppTypeViolative}>
            {translate('Button.Continue')}
          </Button>
        </div>
      </div>
    </StepActionBarPortal>
  );
  const contentActionBar = isEmbedded ? (
    <StepActionBarPortal container={actionBarContainer}>
      <QuestionnaireStepFooter
        onCancel={onCancel}
        onBack={onBack}
        progress={{ completed: completedSectionsCount, total: totalSectionsCount }}
        saveStatus={footerSaveStatus}
        primaryAction={{
          label: translate('Button.Continue'),
          onClick: handleSubmit,
          isDisabled: !isMainQuestionnaireComplete || isSaving,
          isLoading: isSaving,
        }}
      />
    </StepActionBarPortal>
  ) : (
    <StepActionBarPortal container={actionBarContainer}>
      <div className='flex justify-between items-center gap-medium padding-top-medium'>
        {actionBarStatus}
        <div className='flex gap-small'>
          <Button variant='Utility' size='Medium' onClick={onBack}>
            {translate('Button.Back')}
          </Button>
          <Button
            variant='Emphasis'
            size='Medium'
            onClick={handleSubmit}
            isDisabled={!isMainQuestionnaireComplete || isSaving}
            isLoading={isSaving}>
            {translate('Button.Continue')}
          </Button>
        </div>
      </div>
    </StepActionBarPortal>
  );

  return (
    <div className='flex flex-col gap-xxlarge width-full'>
      {isStep0 && initialQuestion && (
        <>
          <QuestionnaireQuestionContainer
            validatedAnswers={pendingAnswers}
            errors={errors}
            question={appTypeQuestionStripped ?? initialQuestion}
            updateAnswer={async (questionId: string, value: string) => {
              const currentAnswer = pendingAnswers.find((a) => a.questionId === questionId);
              const oldIds = currentAnswer ? parseSelectedOptionIds(currentAnswer.value) : [];
              const newIds = parseSelectedOptionIds(value);
              const deselectedIds = oldIds.filter((id) => !newIds.includes(id));
              const deselectedOptions =
                appTypeQuestion && 'options' in appTypeQuestion
                  ? (
                      appTypeQuestion as {
                        options: Array<{
                          id?: string;
                          childQuestions?: Question[];
                          childSections?: Section[];
                        }>;
                      }
                    ).options.filter((opt) => deselectedIds.includes(opt.id ?? ''))
                  : [];
              const childQuestions = validateQuestions(
                deselectedOptions.flatMap((opt) => opt.childQuestions ?? []),
              );
              const childSections = validateSections(
                deselectedOptions.flatMap((opt) => opt.childSections ?? []),
              );
              const unusedIds = [
                ...traverseQuestionsForQuestionIds(childQuestions),
                ...traverseSectionsForQuestionIds(childSections),
              ];
              const otherAnswers = pendingAnswers.filter((a) => a.questionId !== questionId);
              const newAnswers = [
                ...otherAnswers.filter((a) => !unusedIds.includes(a.questionId)),
                { questionId, value },
              ];
              setAnswers(questionId, newAnswers);
              const violated = getAppTypeViolation(newAnswers);
              onViolation?.(!!violated, violated);
              await handleSave(newAnswers);
            }}
          />
          {appTypeActionBar}
        </>
      )}

      {isStep1 && (
        <>
          {!isEmbedded && (
            <span>
              {translate('Progress.SectionsCompleted', {
                completed: completedSectionsCount.toString(),
                total: totalSectionsCount.toString(),
              })}
            </span>
          )}
          <QuestionnaireTelemetryProvider value={telemetry}>
            <QuestionnaireAccordions
              questionnaire={remainingSectionsQuestionnaire}
              answers={pendingAnswers}
              errors={errors}
              isSaving={isSaving}
              setAnswers={setAnswers}
              send={noop}
              save={handleSave}
              goToLanding={noop}
              omitActionBar
              onExpandedSectionChange={onActiveSectionChange}
              violatedSectionIds={violatedSectionIds}
              hideSectionsCompleted={isEmbedded}
            />
          </QuestionnaireTelemetryProvider>
          {contentActionBar}
        </>
      )}
    </div>
  );
};

export default withTranslation(MainQuestionnaire, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
