import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { V1Beta1BuildPreFillRatingState as BuildPreFillRatingState } from '@rbx/client-experience-guidelines-service/v1';
import { withTranslation, useLocalization } from '@rbx/intl';
import BuildPreFillRating from '../components/BuildPreFillRating';
import QuestionnaireAccordions from '../components/QuestionnaireAccordions';
import QuestionnaireProgress from '../components/QuestionnaireProgress';
import QuestionnaireSectionStepper from '../components/QuestionnaireSectionStepper';
import PageLoading from '../components/shared/PageLoading';
import QuestionnaireSubmissionState from '../components/SubmissionState';
import { QUESTIONNAIRE_TRANSLATION_KEYS } from '../constants/questionnaireConstants';
import { TranslationNamespace } from '../constants/translationNamespaces';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import { QuestionnaireTelemetryProvider } from '../contexts/QuestionnaireTelemetryContext';
import useQuestionnaireAttemptTiming from '../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireTelemetry from '../hooks/useQuestionnaireTelemetry';
import useQuestionnaireToast from '../hooks/useQuestionnaireToast';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer, QuestionnaireResponseErrors } from '../interfaces/types';
import applyBuildPreFillAnswers from '../utils/buildPreFillAnswers';
import convertToRobloxLocale from '../utils/localizationHelper';
import {
  useAnswers,
  useBuildPreFillRating,
  useDetailedGuidelines,
  useLatestQuestionnaireId,
  useLatestSubmission,
  useQuestionnaire,
  useSaveAnswers,
  useSubmitAnswers,
  useValidateAnswers,
} from '../utils/queries';
import QuestionnairePreviewContainer from './QuestionnairePreviewContainer';

/**
 * When this is pulled out and is reusable for other teams we will also require
 * another prop called the client which must implement our interface to work on
 * import. Universe ID will also turn into referenceId, agnostic of implementation.
 */
interface QuestionnaireContainerProps {
  universeId: number;
}

enum SubPage {
  Landing,
  Questionnaire,
  Preview,
}

/**
 * Build pre-fill states that can pre-select answers on a fresh questionnaire: `Rated` can still be
 * accepted, and `Accepted` is already the universe's rating before any manual submission.
 */
const PRE_FILLABLE_BUILD_PRE_FILL_STATES: ReadonlySet<string> = new Set([
  BuildPreFillRatingState.Rated,
  BuildPreFillRatingState.Accepted,
]);

const QuestionnaireContainer: FunctionComponent<PropsWithChildren<QuestionnaireContainerProps>> = ({
  universeId,
}) => {
  const router = useRouter();
  const { showToastUserError, showToastSuccess } = useQuestionnaireToast();
  const [errors, setErrors] = useState<QuestionnaireResponseErrors>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editedAnswers, setEditedAnswers] = useState<ValidatedAnswer[] | null>(null);
  const [subPage, setSubPage] = useState<SubPage>(SubPage.Landing);
  const [isEditingFromPreview, setIsEditingFromPreview] = useState(false);
  const [startOnFirstSection, setStartOnFirstSection] = useState(false);
  const [submittedUniverseId, setSubmittedUniverseId] = useState<number | null>(null);
  const startedUniverseIdRef = useRef<number | null>(null);
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);
  const explicitEntryPoint =
    typeof router.query.entryPoint === 'string' ? router.query.entryPoint : undefined;
  const host = useQuestionnaireHost();

  const setAnswers = useCallback(
    (questionId: string, answers: ValidatedAnswer[]) => {
      setEditedAnswers(answers);
      if (errors[questionId]) {
        const errorsCopy = { ...errors };
        delete errorsCopy[questionId];

        setErrors(errorsCopy);
      }
    },
    [errors],
  );

  const {
    data: questionnaireIdData,
    refetch: refetchQuestionnaireId,
    isLoading: isLatestQuestionnaireIdLoading,
  } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;
  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
  });

  const { data: questionnaireData, isLoading: isQuestionnaireLoading } = useQuestionnaire(
    questionnaireId,
    localeCode,
  );

  const getLatestQuestionnaireId = useCallback(async () => {
    const results = await refetchQuestionnaireId({ throwOnError: true });
    return results.data?.questionnaireId;
  }, [refetchQuestionnaireId]);

  const { data: answersData, isLoading: isAnswerLoading } = useAnswers(universeId);

  const pendingAnswers = useMemo(
    () => editedAnswers ?? answersData ?? [],
    [editedAnswers, answersData],
  );

  const { data: submissionData, isLoading: isSubmissionLoading } = useLatestSubmission(universeId);

  const hasSubmittedInSession = submittedUniverseId === universeId;
  const canUseBuildPreFill =
    host.isBuildPreFillEnabled &&
    !hasSubmittedInSession &&
    submissionData !== undefined &&
    submissionData?.submission == null;
  // Not part of the loading gate: the pre-fill rating is optional and must not delay the page.
  const { data: buildPreFillRating } = useBuildPreFillRating(universeId, localeCode, {
    enabled:
      host.isBuildPreFillEnabled && !hasSubmittedInSession && submissionData?.submission == null,
  });
  const preFillableBuildRating =
    canUseBuildPreFill &&
    buildPreFillRating?.state &&
    PRE_FILLABLE_BUILD_PRE_FILL_STATES.has(buildPreFillRating.state)
      ? buildPreFillRating
      : null;
  // An `Accepted` rating is already shown in the guidelines table above, so only `Rated` renders a preview card.
  const previewBuildRating =
    preFillableBuildRating?.state === BuildPreFillRatingState.Rated ? preFillableBuildRating : null;

  // Unused here on purpose: awaiting it in this gate is what runs it alongside the queries above
  // rather than after them, and leaves `QuestionnaireProgress` with no loading state of its own.
  const { isLoading: isDetailedGuidelinesLoading } = useDetailedGuidelines(universeId);
  const {
    submissionState,
    progressState,
  }: {
    submissionState: QuestionnaireSubmissionState;
    progressState: 'submitted' | 'started' | 'not_started';
  } = useMemo(() => {
    const started = (answersData?.length ?? 0) > 0;
    if (submissionData?.submission == null) {
      return {
        submissionState: QuestionnaireSubmissionState.SubmittedNone,
        progressState: started ? 'started' : 'not_started',
      };
    }

    // Check if the latest submission was indeed for the latest questionnaire version
    if (questionnaireId === submissionData.questionnaireId) {
      return {
        submissionState: QuestionnaireSubmissionState.SubmittedCurrentVersion,
        progressState: started ? 'started' : 'submitted',
      };
    }
    return {
      submissionState: QuestionnaireSubmissionState.SubmittedOldVersion,
      progressState: started ? 'started' : 'submitted',
    };
  }, [answersData?.length, questionnaireId, submissionData]);

  const { mutateAsync: submitAnswers } = useSubmitAnswers(universeId);
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const { mutateAsync: validateAnswers } = useValidateAnswers();

  const isAttemptActive = subPage === SubPage.Questionnaire || subPage === SubPage.Preview;
  useQuestionnaireAttemptTiming(universeId, questionnaireId, isAttemptActive);

  const telemetry = useQuestionnaireTelemetry({
    attemptId,
    entryPoint,
    locale,
    questionnaireId,
    universeId,
  });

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

        await saveAnswers({
          questionnaireId,
          answers: answersToSave ?? pendingAnswers,
        });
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

  const attemptShowPreview = useCallback(async () => {
    if (!questionnaireId) {
      showToastUserError(
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_TITLE,
        QUESTIONNAIRE_TRANSLATION_KEYS.MISSING_QUESTIONNAIRE_ID_MESSAGE,
      );
      return false;
    }

    try {
      setIsSaving(true);
      const validationResult = await validateAnswers({
        questionnaireId,
        answers: pendingAnswers,
      });
      if (validationResult.isValid !== true) {
        if (validationResult.failures != null) {
          const responseErrors: QuestionnaireResponseErrors = {};
          validationResult.failures.forEach((failure) => {
            if (failure.questionId != null) {
              responseErrors[failure.questionId] = true;
            }
          });
          setErrors(responseErrors);
          showToastUserError('Title.ValidationFailed', 'Message.ValidationFailed');
        }
        return false;
      }
      setStartOnFirstSection(false);
      setSubPage(SubPage.Preview);
      return true;
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [questionnaireId, showToastUserError, validateAnswers, pendingAnswers]);

  const goToQuestionnaire = useCallback(() => {
    setSubPage(SubPage.Questionnaire);
    document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
  }, [host.scrollContainerId]);

  const goToLanding = useCallback(() => {
    setSubPage(SubPage.Landing);
  }, []);

  const handleStartQuestionnaire = useCallback(() => {
    setIsEditingFromPreview(false);
    // Only pre-fill on first entry after confirming there is no saved draft. A slow rating must
    // not change answers when the creator has already started.
    if (
      startedUniverseIdRef.current !== universeId &&
      answersData?.length === 0 &&
      pendingAnswers.length === 0 &&
      preFillableBuildRating &&
      questionnaireData
    ) {
      const prefilledAnswers = applyBuildPreFillAnswers(
        questionnaireData.sections,
        [],
        preFillableBuildRating.ageRecommendationDetails?.experienceDescriptorUsages?.items ?? [],
        preFillableBuildRating.restrictedCountries ?? [],
      );
      if (prefilledAnswers.length > 0) {
        setEditedAnswers(prefilledAnswers);
        setStartOnFirstSection(true);
      }
    } else {
      setStartOnFirstSection(false);
    }
    startedUniverseIdRef.current = universeId;
    startAttempt({ onStarted: goToQuestionnaire });
  }, [
    answersData?.length,
    goToQuestionnaire,
    pendingAnswers.length,
    preFillableBuildRating,
    questionnaireData,
    startAttempt,
    universeId,
  ]);

  const isInitialDataLoading =
    isLatestQuestionnaireIdLoading ||
    isAnswerLoading ||
    isSubmissionLoading ||
    isQuestionnaireLoading ||
    isDetailedGuidelinesLoading;

  // Hosts that opt in (e.g. Studio) skip the landing/status sub-page and open straight on the form
  // once its data has loaded.
  const hasAutoStartedRef = useRef(false);
  useLayoutEffect(() => {
    if (
      host.startOnQuestionnaire &&
      !hasAutoStartedRef.current &&
      !isInitialDataLoading &&
      subPage === SubPage.Landing
    ) {
      hasAutoStartedRef.current = true;
      handleStartQuestionnaire();
    }
  }, [host.startOnQuestionnaire, isInitialDataLoading, subPage, handleStartQuestionnaire]);

  const attemptSubmit = async () => {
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

      setIsSaving(true);
      await submitAnswers({ questionnaireId, answers: pendingAnswers });
      completeAttempt();
      setSubmittedUniverseId(universeId);
      setEditedAnswers(null);
      showToastSuccess(true);
      setSubPage(SubPage.Landing);
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    } finally {
      setIsSaving(false);
    }
  };

  const attemptEdit = async () => {
    try {
      const currQuestionnaireId = await getLatestQuestionnaireId();
      if (currQuestionnaireId !== questionnaireId) {
        showToastUserError(
          QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_TITLE,
          QUESTIONNAIRE_TRANSLATION_KEYS.CHANGED_QUESTIONNAIRE_ID_MESSAGE,
        );
        return;
      }
      setIsEditingFromPreview(true);
      goToQuestionnaire();
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    }
  };

  const questionnaireFormProps = useMemo(
    () => ({
      answers: pendingAnswers,
      errors,
      isSaving,
      setAnswers,
      send: attemptShowPreview,
      save: attemptSave,
      goToLanding,
    }),
    [pendingAnswers, errors, isSaving, setAnswers, attemptShowPreview, attemptSave, goToLanding],
  );

  if (isInitialDataLoading) {
    return <PageLoading />;
  }

  return (
    <div className='flex flex-col gap-xxlarge max-width-[700px]'>
      {subPage === SubPage.Landing && (
        <QuestionnaireProgress
          onClick={handleStartQuestionnaire}
          universeId={universeId}
          progressState={progressState}
          submissionState={submissionState}
          isContentMaturityEnabled
          isIncreaseMaturityEnabled
          estimatedRating={
            previewBuildRating ? <BuildPreFillRating rating={previewBuildRating} /> : null
          }
        />
      )}

      {subPage === SubPage.Questionnaire && questionnaireData && (
        <QuestionnaireTelemetryProvider value={telemetry}>
          {isEditingFromPreview ? (
            <QuestionnaireAccordions
              questionnaire={questionnaireData}
              {...questionnaireFormProps}
            />
          ) : (
            <QuestionnaireSectionStepper
              questionnaire={questionnaireData}
              // Let creators review the pre-fill from the beginning even if every step is complete.
              initialStepIndex={startOnFirstSection ? 0 : undefined}
              {...questionnaireFormProps}
            />
          )}
        </QuestionnaireTelemetryProvider>
      )}

      {subPage === SubPage.Preview && questionnaireId && (
        <QuestionnairePreviewContainer
          universeId={universeId}
          questionnaireId={questionnaireId}
          questionnaireResponse={{
            answers: pendingAnswers,
          }}
          onEdit={attemptEdit}
          attemptSubmit={attemptSubmit}
          isSaving={isSaving}
          moveBackAScreen={goToQuestionnaire}
          isContentMaturityEnabled
          isIncreaseMaturityEnabled={false}
        />
      )}
    </div>
  );
};

export default withTranslation(QuestionnaireContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
