import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import PageLoading from '../../components/shared/PageLoading';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../contexts/QuestionnaireHostContext';
import useQuestionnaireAttemptTiming from '../../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireTelemetryLogger from '../../hooks/useQuestionnaireTelemetryLogger';
import useQuestionnaireToast from '../../hooks/useQuestionnaireToast';
import networkRequestManager from '../../implementations/QuestionnaireNetworkRequestManager';
import convertToRobloxLocale from '../../utils/localizationHelper';
import {
  getDetailedGuidelinesV2QueryKey,
  getMetadataStatusQueryKey,
  getQuestionnairePublishStatusListQueryKey,
  useAnswers,
  useDetailedGuidelinesV2,
  useLatestQuestionnaireId,
  useQuestionnaire,
} from '../../utils/queries';
import {
  logQuestionnaireGuidanceToggled,
  logQuestionnaireStepViewed,
  type QuestionnaireEventContext,
  type QuestionnaireGuidanceToggle,
  type QuestionnaireStepView,
} from '../../utils/questionnaireEvents';
import type { TPublishingQuestionnaireProps } from '../PublishingQuestionnaire';
import QuestionnaireStepperV2 from './stepper/QuestionnaireStepperV2';
import StepLoadFallback from './stepper/StepLoadFallback';

// Leaving waits this long at most for the steps to settle, so a stalled save can't trap the creator.
const STEPPER_IDLE_TIMEOUT_MS = 10_000;

// `variant` is ignored: no V2 host renders the questionnaire in a dialog yet.
const PublishingQuestionnaireV2Flow: FunctionComponent<TPublishingQuestionnaireProps> = ({
  universeId,
  onBack,
  onCancel,
  onSubmitted,
  entryPoint: explicitEntryPoint,
  onBusyChange,
  gameDetails,
  submitAction = 'Publish',
  canSkipAgeVerification,
}) => {
  const queryClient = useQueryClient();
  const { surface } = useQuestionnaireHost();
  const { showToastError } = useQuestionnaireToast();
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Busy is reported from the handlers that change it, so a host dialog never lags behind.
  const busyRef = useRef({ isLeaving: false, isStepperBusy: false });
  const reportBusy = useCallback(
    (next: Partial<typeof busyRef.current>) => {
      busyRef.current = { ...busyRef.current, ...next };
      onBusyChange?.(busyRef.current.isLeaving || busyRef.current.isStepperBusy);
    },
    [onBusyChange],
  );
  // An unmount mid-operation (e.g. after a successful publish) skips the handlers' resets.
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  const stepperIdleWaitersRef = useRef<Array<() => void>>([]);
  const waitForStepperIdle = useCallback(
    () =>
      new Promise<void>((resolve) => {
        const timeoutId = window.setTimeout(resolve, STEPPER_IDLE_TIMEOUT_MS);
        stepperIdleWaitersRef.current.push(() => {
          window.clearTimeout(timeoutId);
          resolve();
        });
      }),
    [],
  );
  const handleStepperBusyChange = useCallback(
    (isStepperBusy: boolean) => {
      reportBusy({ isStepperBusy });
      if (!isStepperBusy) {
        const waiters = stepperIdleWaitersRef.current;
        stepperIdleWaitersRef.current = [];
        for (const resolve of waiters) {
          resolve();
        }
      }
    },
    [reportBusy],
  );

  const {
    data: questionnaireIdData,
    isPending: isQuestionnaireIdPending,
    isFetching: isQuestionnaireIdFetching,
    refetch: refetchQuestionnaireId,
  } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;
  const isOverEighteenQuestionnaire = questionnaireIdData?.isOverEighteenQuestionnaire ?? true;
  const {
    data: questionnaireData,
    isPending: isQuestionnairePending,
    isFetching: isQuestionnaireFetching,
    refetch: refetchQuestionnaire,
  } = useQuestionnaire(questionnaireId, localeCode);
  const {
    data: answersData,
    isPending: isAnswersPending,
    isFetching: isAnswersFetching,
    refetch: refetchAnswers,
  } = useAnswers(universeId);
  // Loaded up front so the moderation warning doesn't shift the steps after first paint.
  const { isLoading: isDetailedGuidelinesLoading } = useDetailedGuidelinesV2(universeId);

  const telemetryParameters = useMemo(
    () => ({
      ...(surface === undefined ? {} : { surface }),
      ui_version: 'v2',
      is_over_eighteen_questionnaire: String(isOverEighteenQuestionnaire),
    }),
    [isOverEighteenQuestionnaire, surface],
  );

  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
    parameters: telemetryParameters,
  });

  const telemetryLogger = useQuestionnaireTelemetryLogger();
  // Completion clears the attempt; events after it belong to no attempt.
  const eventContext = useMemo<QuestionnaireEventContext | null>(
    () =>
      questionnaireId && attemptId
        ? {
            attemptId,
            entryPoint,
            locale,
            questionnaireId,
            universeId,
            parameters: telemetryParameters,
          }
        : null,
    [attemptId, entryPoint, locale, questionnaireId, telemetryParameters, universeId],
  );
  const handleStepViewed = useCallback(
    (step: QuestionnaireStepView) => {
      if (eventContext) {
        logQuestionnaireStepViewed(telemetryLogger, eventContext, step);
      }
    },
    [eventContext, telemetryLogger],
  );
  const handleGuidanceToggled = useCallback(
    (toggle: QuestionnaireGuidanceToggle) => {
      if (eventContext) {
        logQuestionnaireGuidanceToggled(telemetryLogger, eventContext, toggle);
      }
    },
    [eventContext, telemetryLogger],
  );

  const isInitialDataLoading =
    isQuestionnaireIdPending ||
    isAnswersPending ||
    (questionnaireId !== undefined && isQuestionnairePending) ||
    isDetailedGuidelinesLoading;
  // Never open the steps without the saved answers, or autosave would overwrite the draft.
  const shouldShowLoadFailure = !questionnaireId || !questionnaireData || answersData === undefined;
  const isRetryingLoad = isQuestionnaireIdFetching || isQuestionnaireFetching || isAnswersFetching;
  const isReadyToStart = !isInitialDataLoading && !shouldShowLoadFailure;

  // Gate on this rather than `attemptId`, which completion clears before the host finishes.
  const [hasStartedAttempt, setHasStartedAttempt] = useState(false);
  const hasStartedRef = useRef(false);
  useEffect(() => {
    if (hasStartedRef.current || !isReadyToStart) {
      return;
    }
    hasStartedRef.current = true;
    startAttempt({ onStarted: () => setHasStartedAttempt(true) });
  }, [isReadyToStart, startAttempt]);

  const isStepperVisible = isReadyToStart && hasStartedAttempt;
  useQuestionnaireAttemptTiming(universeId, questionnaireId, isStepperVisible);

  const handleRetryLoad = useCallback(() => {
    void refetchQuestionnaireId();
    void refetchAnswers();
    if (questionnaireId !== undefined) {
      void refetchQuestionnaire();
    }
  }, [questionnaireId, refetchAnswers, refetchQuestionnaire, refetchQuestionnaireId]);

  const [isLeaving, setIsLeavingState] = useState(false);
  const setIsLeaving = useCallback(
    (value: boolean) => {
      setIsLeavingState(value);
      reportBusy({ isLeaving: value });
    },
    [reportBusy],
  );
  const handleExit = useCallback(
    async (onExit: () => void | Promise<void>) => {
      if (busyRef.current.isLeaving) {
        return;
      }
      setIsLeaving(true);
      try {
        // Leaving mid-save could drop the latest answers, so wait for the steps to settle.
        if (busyRef.current.isStepperBusy) {
          await waitForStepperIdle();
        }
        await onExit();
      } catch (error) {
        // These keys live in the questionnaire namespace, not `CreatorDashboard.Error`.
        networkRequestManager.handleNetworkRequestFailure(error, (titleKey, messageKey) => {
          showToastError(
            translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, titleKey),
            translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, messageKey),
          );
        });
      } finally {
        if (isMountedRef.current) {
          setIsLeaving(false);
        }
      }
    },
    [setIsLeaving, showToastError, translateWithNamespace, waitForStepperIdle],
  );
  const handleBack = useCallback(() => {
    void handleExit(onBack);
  }, [handleExit, onBack]);
  const handleCancel = useCallback(() => {
    void handleExit(onCancel);
  }, [handleExit, onCancel]);

  // A retry after the host rejects only calls `onSubmitted` again, so completion logs once.
  const hasCompletedRef = useRef(false);
  const handleCompleted = useCallback(async () => {
    if (!hasCompletedRef.current) {
      hasCompletedRef.current = true;
      completeAttempt({
        submit_action: submitAction.toLowerCase(),
        can_skip_age_verification: String(canSkipAgeVerification),
      });
      void queryClient.invalidateQueries({
        queryKey: getQuestionnairePublishStatusListQueryKey(universeId),
      });
      void queryClient.invalidateQueries({ queryKey: getDetailedGuidelinesV2QueryKey(universeId) });
      void queryClient.invalidateQueries({ queryKey: getMetadataStatusQueryKey(universeId) });
    }
    // The host's next screen confirms success, so there is no toast here.
    await onSubmitted();
  }, [canSkipAgeVerification, completeAttempt, onSubmitted, queryClient, submitAction, universeId]);

  if (!isStepperVisible) {
    return (
      <StepLoadFallback
        isLoading={!shouldShowLoadFailure || isInitialDataLoading || isRetryingLoad || isLeaving}
        onRetry={handleRetryLoad}
        onBack={handleBack}
        onCancel={handleCancel}
        isFooterInline
      />
    );
  }

  return (
    <>
      {isLeaving && <PageLoading />}
      {/* Hidden rather than unmounted, so a failed exit returns to the same step. */}
      <div className={isLeaving ? 'hidden' : 'height-full'}>
        <QuestionnaireStepperV2
          universeId={universeId}
          attemptId={attemptId}
          entryPoint={entryPoint}
          layout='Embedded'
          onComplete={handleCompleted}
          onCancel={handleCancel}
          onBackFromFirstStep={handleBack}
          onBusyChange={handleStepperBusyChange}
          telemetryParameters={telemetryParameters}
          onStepViewed={handleStepViewed}
          onGuidanceToggled={handleGuidanceToggled}
          gameDetails={gameDetails}
          submitAction={submitAction}
          canSkipAgeVerification={canSkipAgeVerification}
          isHidden={isLeaving}
        />
      </div>
    </>
  );
};

const TranslatedPublishingQuestionnaireV2Flow = withTranslation(PublishingQuestionnaireV2Flow, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  TranslationNamespace.Controls,
  TranslationNamespace.CommonUIControls,
]);

/** The V2 publishing questionnaire: opens on the steps, with explicit inputs and no route effects. */
const PublishingQuestionnaireV2: FunctionComponent<TPublishingQuestionnaireProps> = (props) => (
  <TranslatedPublishingQuestionnaireV2Flow key={props.universeId} {...props} />
);

export default PublishingQuestionnaireV2;
