import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { MetadataStatus } from '../../clients/experienceQuestionnaire';
import { getResponseFromError } from '../../clients/getResponseFromError';
import PageLoading from '../../components/shared/PageLoading';
import { EDIT_REFUSED_TOAST_TITLE } from '../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../contexts/QuestionnaireHostContext';
import {
  QuestionnaireStepFailureProvider,
  type QuestionnaireStepFailureContextValue,
} from '../../contexts/QuestionnaireStepFailureContext';
import useLoadFailure from '../../hooks/useLoadFailure';
import useModeratorProposal, { type TModeratorProposal } from '../../hooks/useModeratorProposal';
import useProposedPreview from '../../hooks/useProposedPreview';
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
  useMetadataStatus,
  useQuestionnaire,
} from '../../utils/queries';
import {
  getQuestionnaireEntryPoint,
  logQuestionnaireGuidanceToggled,
  logQuestionnaireStepViewed,
  type QuestionnaireEventContext,
  type QuestionnaireGuidanceToggle,
  type QuestionnaireStepFailure,
  type QuestionnaireStepFailureReason,
  type QuestionnaireStepView,
} from '../../utils/questionnaireEvents';
import type { TPublishingQuestionnaireProps } from '../PublishingQuestionnaire';
import ModerationFeedbackAlert from './ModerationFeedbackAlert';
import EmbeddedProposalReview from './stepper/EmbeddedProposalReview';
import EmbeddedQuestionnaireHeader from './stepper/EmbeddedQuestionnaireHeader';
import ProposalNotice from './stepper/ProposalNotice';
import QuestionnaireStepperV2 from './stepper/QuestionnaireStepperV2';
import StepLoadFallback, { QuestionnaireStepsSkeleton } from './stepper/StepLoadFallback';
import useQuestionnaireV2Steps from './stepper/useQuestionnaireV2Steps';

// Load failures before the steps open have no step yet.
const LOAD_STEP_NAME = 'questionnaire';
// The moderator's proposal, shown before the steps; it is a step of its own for telemetry.
const PROPOSAL_STEP_VIEW: QuestionnaireStepView = {
  stepName: 'proposal',
  stepIndex: 0,
  stepCount: 1,
};
// Leaving waits this long at most for the steps to settle, so a stalled save can't trap the creator.
const STEPPER_IDLE_TIMEOUT_MS = 10_000;
const HTTP_CLIENT_ERROR_MIN = 400;
const HTTP_CLIENT_ERROR_MAX = 499;
/** `edit` starts from the proposed answers and `start` from the creator's own draft. */
type TProposalStepsMode = 'regular' | 'edit' | 'start';
type TProposalOperation = 'accept' | 'edit' | 'reset';

// `variant` is ignored: a dialog gets the same embedded layout as Studio.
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
  onHeadingChange,
  enableProposedIarcQuestionnaire = false,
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
  const busyRef = useRef({ isLeaving: false, isStepperBusy: false, isProposalBusy: false });
  const reportBusy = useCallback(
    (next: Partial<typeof busyRef.current>) => {
      busyRef.current = { ...busyRef.current, ...next };
      const { isLeaving, isStepperBusy, isProposalBusy } = busyRef.current;
      onBusyChange?.(isLeaving || isStepperBusy || isProposalBusy);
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
  // For the loading view: the steps always open on the first one.
  const { steps: initialSteps } = useQuestionnaireV2Steps({
    isEmbedded: true,
    hasGameDetailsStep: gameDetails !== undefined,
    questionnaire: questionnaireData,
    isOverEighteenQuestionnaire,
    selectedStepKey: null,
  });

  // Read once, so a late flag can't swap an open edit for the proposal.
  const [isProposalEnabled] = useState(enableProposedIarcQuestionnaire);
  const {
    proposal: loadedProposal,
    isLoading: isProposalLoading,
    isError: isProposalError,
    acceptProposal,
    copyProposalToDraft,
    clearDraft,
  } = useModeratorProposal(universeId, { enabled: isProposalEnabled });
  const { data: metadataStatusData, isLoading: isMetadataStatusLoading } = useMetadataStatus(
    universeId,
    { enabled: isProposalEnabled },
  );
  const metadataStatus = metadataStatusData?.status;
  // Kept from the start, so refetches don't swap what the creator is looking at.
  const [proposal, setProposal] = useState<TModeratorProposal | null | undefined>(undefined);
  const [view, setView] = useState<'proposal' | 'steps'>('steps');
  const [stepsMode, setStepsMode] = useState<TProposalStepsMode>('regular');
  // Decided on entering the steps, so fixing the genre there doesn't drop the step underfoot.
  const [isGameDetailsSkipped, setIsGameDetailsSkipped] = useState(false);
  const [stepperKey, setStepperKey] = useState(0);
  const [proposalOperation, setProposalOperation] = useState<TProposalOperation | null>(null);
  // Set after a refused Edit, which won't succeed on a retry.
  const [isEditRefused, setIsEditRefused] = useState(false);
  // Reset clears the proposed answers, so their notice hides until the next Edit.
  const [hasResetProposal, setHasResetProposal] = useState(false);

  let hasProposal: boolean | undefined;
  if (proposal !== undefined) {
    hasProposal = proposal !== null;
  } else if (isProposalEnabled && !isProposalLoading) {
    hasProposal = loadedProposal !== undefined;
  }
  const proposalAction = stepsMode === 'regular' ? undefined : stepsMode;
  const telemetryParameters = useMemo(
    () => ({
      ...(surface === undefined ? {} : { surface }),
      ui_version: 'v2',
      is_over_eighteen_questionnaire: String(isOverEighteenQuestionnaire),
      ...(hasProposal === undefined ? {} : { has_proposal: String(hasProposal) }),
      ...(proposalAction === undefined ? {} : { proposal_action: proposalAction }),
    }),
    [hasProposal, isOverEighteenQuestionnaire, proposalAction, surface],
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
  // Failures log outside an attempt too, before it starts and after it completes.
  const noAttemptEventContext = useMemo<QuestionnaireEventContext>(
    () => ({
      attemptId: '',
      entryPoint: getQuestionnaireEntryPoint(explicitEntryPoint),
      locale,
      questionnaireId: questionnaireId ?? '',
      universeId,
      parameters: telemetryParameters,
    }),
    [explicitEntryPoint, locale, questionnaireId, telemetryParameters, universeId],
  );
  const handleStepViewed = useCallback(
    (step: QuestionnaireStepView) => {
      const context = eventContext ?? (step.failure ? noAttemptEventContext : null);
      if (context) {
        logQuestionnaireStepViewed(telemetryLogger, context, step);
      }
    },
    [eventContext, noAttemptEventContext, telemetryLogger],
  );
  const handleGuidanceToggled = useCallback(
    (toggle: QuestionnaireGuidanceToggle) => {
      if (eventContext) {
        logQuestionnaireGuidanceToggled(telemetryLogger, eventContext, toggle);
      }
    },
    [eventContext, telemetryLogger],
  );

  // Gate on this rather than `attemptId`, which completion clears before the host finishes.
  const [hasStartedAttempt, setHasStartedAttempt] = useState(false);
  // The proposal decides the first view, so it loads with the rest; later refetches don't block.
  const isInitialDataLoading =
    isQuestionnaireIdPending ||
    isAnswersPending ||
    (questionnaireId !== undefined && isQuestionnairePending) ||
    isDetailedGuidelinesLoading ||
    (!hasStartedAttempt && (isProposalLoading || isMetadataStatusLoading));
  // Never open the steps without the saved answers, or autosave would overwrite the draft.
  const isQuestionnaireMissing = !questionnaireId || !questionnaireData;
  const shouldShowLoadFailure = isQuestionnaireMissing || answersData === undefined;
  // Once shown, the failure stays through a retry, including the questionnaire a new id fetches.
  const hasLoadFailed = useLoadFailure(!isInitialDataLoading, !shouldShowLoadFailure);
  const isRetryingLoad = isQuestionnaireIdFetching || isQuestionnaireFetching || isAnswersFetching;
  const isReadyToStart = !isInitialDataLoading && !shouldShowLoadFailure;

  const hasStartedRef = useRef(false);
  const hasProposalLoadFailedRef = useRef(false);
  // Each visit to the proposal logs one view.
  const proposalVisitRef = useRef(0);
  const showProposal = useCallback(() => {
    proposalVisitRef.current += 1;
    setView('proposal');
  }, []);
  useEffect(() => {
    if (hasStartedRef.current || !isReadyToStart) {
      return;
    }
    hasStartedRef.current = true;
    const startingProposal = isProposalEnabled ? (loadedProposal ?? null) : undefined;
    hasProposalLoadFailedRef.current = isProposalEnabled && isProposalError;
    startAttempt({
      onStarted: () => {
        setHasStartedAttempt(true);
        setProposal(startingProposal);
        if (startingProposal) {
          showProposal();
        }
      },
    });
  }, [
    isProposalEnabled,
    isProposalError,
    isReadyToStart,
    loadedProposal,
    showProposal,
    startAttempt,
  ]);

  const isStepperVisible = isReadyToStart && hasStartedAttempt;
  useQuestionnaireAttemptTiming(universeId, questionnaireId, isStepperVisible);

  // Refetches only what failed; a new questionnaire id fetches its questionnaire by itself.
  const handleRetryLoad = useCallback(() => {
    if (!questionnaireId) {
      void refetchQuestionnaireId();
    } else if (!questionnaireData) {
      void refetchQuestionnaire();
    }
    if (answersData === undefined) {
      void refetchAnswers();
    }
  }, [
    answersData,
    questionnaireData,
    questionnaireId,
    refetchAnswers,
    refetchQuestionnaire,
    refetchQuestionnaireId,
  ]);

  const loadFailureContext = useMemo<QuestionnaireStepFailureContextValue>(
    () => ({
      onFailure: (failure: QuestionnaireStepFailure) =>
        handleStepViewed({ stepName: LOAD_STEP_NAME, stepIndex: 0, stepCount: 0, failure }),
    }),
    [handleStepViewed],
  );

  const [isLeaving, setIsLeavingState] = useState(false);
  const setIsLeaving = useCallback(
    (value: boolean) => {
      setIsLeavingState(value);
      reportBusy({ isLeaving: value });
    },
    [reportBusy],
  );

  const [acceptFailureReason, setAcceptFailureReason] =
    useState<QuestionnaireStepFailureReason | null>(null);
  const [hasProposedPreviewFailed, setHasProposedPreviewFailed] = useState(false);
  const isProposalFailureShown =
    view === 'proposal' && (acceptFailureReason !== null || hasProposedPreviewFailed);
  // Shown with the steps and their loading view; reported before paint so the host shows one title.
  const isHeadingShown = !hasLoadFailed && !isLeaving && !isProposalFailureShown;
  const heading = translateWithNamespace(
    TranslationNamespace.DeveloperQuestionnaire,
    'Heading.ContentQuestionnaire',
  );
  useLayoutEffect(() => {
    if (!onHeadingChange || !isHeadingShown) {
      return undefined;
    }
    onHeadingChange(heading);
    return () => onHeadingChange(null);
  }, [heading, isHeadingShown, onHeadingChange]);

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
  const submitToHost = useCallback(
    async (extraParameters?: Readonly<Record<string, string>>) => {
      if (!hasCompletedRef.current) {
        hasCompletedRef.current = true;
        completeAttempt({
          submit_action: submitAction.toLowerCase(),
          can_skip_age_verification: String(canSkipAgeVerification),
          ...extraParameters,
        });
      }
      // The host's next screen confirms success, so there is no toast here.
      await onSubmitted();
    },
    [canSkipAgeVerification, completeAttempt, onSubmitted, submitAction],
  );
  // Accept skips this: `acceptProposal` refreshes its own queries.
  const handleCompleted = useCallback(async () => {
    if (!hasCompletedRef.current) {
      void queryClient.invalidateQueries({
        queryKey: getQuestionnairePublishStatusListQueryKey(universeId),
      });
      void queryClient.invalidateQueries({
        queryKey: getDetailedGuidelinesV2QueryKey(universeId),
      });
      void queryClient.invalidateQueries({ queryKey: getMetadataStatusQueryKey(universeId) });
    }
    await submitToHost();
  }, [queryClient, submitToHost, universeId]);

  // The steps' last view, so a failure outside them can name the step it happened on.
  const currentStepViewRef = useRef<QuestionnaireStepView>(PROPOSAL_STEP_VIEW);
  const handleStepperStepViewed = useCallback(
    (step: QuestionnaireStepView) => {
      if (!step.failure) {
        currentStepViewRef.current = step;
      }
      handleStepViewed(step);
    },
    [handleStepViewed],
  );
  const logProposalFailure = useCallback(
    (reason: QuestionnaireStepFailureReason, step = PROPOSAL_STEP_VIEW, httpStatus?: number) =>
      handleStepViewed({ ...step, failure: { reason, isRetry: false, httpStatus } }),
    [handleStepViewed],
  );
  // Without the review, the creator answers the questionnaire as usual.
  useEffect(() => {
    if (hasStartedAttempt && hasProposalLoadFailedRef.current) {
      hasProposalLoadFailedRef.current = false;
      logProposalFailure('proposalLoad');
    }
  }, [hasStartedAttempt, logProposalFailure]);

  const loggedProposalVisitRef = useRef(0);
  const handleProposalContentShown = useCallback(() => {
    if (loggedProposalVisitRef.current !== proposalVisitRef.current) {
      loggedProposalVisitRef.current = proposalVisitRef.current;
      handleStepViewed(PROPOSAL_STEP_VIEW);
    }
  }, [handleStepViewed]);

  const {
    data: proposedPreview,
    isPending: isProposedPreviewPending,
    retry: retryProposedPreview,
  } = useProposedPreview(universeId, proposal, {
    enabled: view === 'proposal',
    onSuccess: () => setHasProposedPreviewFailed(false),
    onError: (error) => {
      const status = getResponseFromError(error)?.status ?? 0;
      // A stale or missing proposal can't be accepted, so the creator answers the questions.
      if (status >= HTTP_CLIENT_ERROR_MIN && status <= HTTP_CLIENT_ERROR_MAX) {
        setView('steps');
      } else {
        setHasProposedPreviewFailed(true);
      }
    },
  });

  // One at a time, and busy throughout, so a host dialog can't close mid-operation.
  const runProposalOperation = useCallback(
    async (operation: TProposalOperation, run: () => Promise<void>) => {
      if (busyRef.current.isProposalBusy) {
        return;
      }
      setProposalOperation(operation);
      reportBusy({ isProposalBusy: true });
      try {
        await run();
      } finally {
        setProposalOperation(null);
        reportBusy({ isProposalBusy: false });
      }
    },
    [reportBusy],
  );
  // This key lives in the questionnaire namespace, not `CreatorDashboard.Error`.
  // It already says to try again, so there is no message.
  const showUnexpectedError = useCallback(() => {
    showToastError(
      translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, 'Error.Unexpected'),
      '',
    );
  }, [showToastError, translateWithNamespace]);

  // A retry after the host rejects only calls `onSubmitted` again.
  const hasAcceptedRef = useRef(false);
  const handleAccept = useCallback(() => {
    void runProposalOperation('accept', async () => {
      let failureReason: QuestionnaireStepFailureReason = 'proposalAccept';
      try {
        if (!hasAcceptedRef.current) {
          // The kept proposal, so a refetch that drops it can't fail the accept.
          const outcome = await acceptProposal({ proposal: proposal ?? undefined });
          if (outcome === 'failed') {
            setAcceptFailureReason('proposalAcceptStatus');
            return;
          }
          // Like Submit and publish, a timeout continues: the publish itself succeeded.
          hasAcceptedRef.current = true;
        }
        failureReason = 'hostSubmit';
        await submitToHost({ proposal_action: 'accept' });
        setAcceptFailureReason(null);
      } catch {
        setAcceptFailureReason(failureReason);
      }
    });
  }, [acceptProposal, proposal, runProposalOperation, submitToHost]);
  const handleDismissAcceptFailure = useCallback(() => setAcceptFailureReason(null), []);

  const openProposalSteps = useCallback(
    (mode: Exclude<TProposalStepsMode, 'regular'>) => {
      setIsGameDetailsSkipped(mode === 'edit' && metadataStatus === MetadataStatus.Complete);
      setHasResetProposal(false);
      setStepsMode(mode);
      setView('steps');
    },
    [metadataStatus],
  );
  const handleEdit = useCallback(() => {
    void runProposalOperation('edit', async () => {
      try {
        await copyProposalToDraft();
      } catch (error) {
        const status = getResponseFromError(error)?.status;
        // The server refuses this creator's Edit; a 5xx may pass on a retry.
        if (status === 409 || status === 404) {
          setIsEditRefused(true);
          showToastError(EDIT_REFUSED_TOAST_TITLE, '');
        } else {
          showUnexpectedError();
        }
        logProposalFailure('proposalEdit', PROPOSAL_STEP_VIEW, status);
        return;
      }
      openProposalSteps('edit');
    });
  }, [
    copyProposalToDraft,
    logProposalFailure,
    openProposalSteps,
    runProposalOperation,
    showToastError,
    showUnexpectedError,
  ]);
  const handleStart = useCallback(() => openProposalSteps('start'), [openProposalSteps]);
  const handleReset = useCallback(() => {
    if (!proposal) {
      return;
    }
    void runProposalOperation('reset', async () => {
      // A save landing after the clear would restore answers, so the steps go inert.
      if (busyRef.current.isStepperBusy) {
        await waitForStepperIdle();
      }
      try {
        // The drafts Edit filled.
        await clearDraft({
          mainQuestionnaireId: proposal.mainQuestionnaireId,
          additionalQuestionnaireId: proposal.additionalQuestionnaireId,
        });
      } catch (error) {
        showUnexpectedError();
        logProposalFailure(
          'proposalReset',
          currentStepViewRef.current,
          getResponseFromError(error)?.status,
        );
        return;
      }
      setHasResetProposal(true);
      // Remounting reopens the steps on the first one with the cleared answers.
      setStepperKey((key) => key + 1);
    });
  }, [
    clearDraft,
    logProposalFailure,
    proposal,
    runProposalOperation,
    showUnexpectedError,
    waitForStepperIdle,
  ]);
  const handleBackToProposal = useCallback(() => {
    setStepsMode('regular');
    showProposal();
  }, [showProposal]);
  const proposalFailureContext = useMemo<QuestionnaireStepFailureContextValue>(
    () => ({
      onFailure: (failure: QuestionnaireStepFailure) =>
        handleStepViewed({ ...PROPOSAL_STEP_VIEW, failure }),
    }),
    [handleStepViewed],
  );

  // The server refuses Edit unless the proposal is on the creator's latest questionnaire.
  const canEditProposal =
    isOverEighteenQuestionnaire &&
    !!proposal &&
    !!questionnaireId &&
    proposal.mainQuestionnaireId.toLowerCase() === questionnaireId.toLowerCase() &&
    !isEditRefused;
  let proposalContent = (
    <EmbeddedProposalReview
      proposedPreview={proposedPreview}
      submittedUtc={proposal?.submittedUtc}
      isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
      canEdit={canEditProposal}
      isMetadataIncomplete={metadataStatus === MetadataStatus.Incomplete}
      isAccepting={proposalOperation === 'accept'}
      isEditing={proposalOperation === 'edit'}
      onAccept={handleAccept}
      onEdit={handleEdit}
      onStart={handleStart}
      onContentShown={handleProposalContentShown}
      onCancel={handleCancel}
      onBack={handleBack}
    />
  );
  if (acceptFailureReason !== null) {
    const isRetryingAccept = proposalOperation === 'accept';
    proposalContent = (
      <StepLoadFallback
        hasFailed
        isRetrying={isRetryingAccept}
        failureReason={acceptFailureReason}
        onRetry={handleAccept}
        onCancel={handleCancel}
        failureTitle={
          // The proposal was accepted; only the host's next step failed.
          acceptFailureReason === 'hostSubmit'
            ? translateWithNamespace(TranslationNamespace.Error, 'Heading.GenericError')
            : translateWithNamespace(
                TranslationNamespace.DeveloperQuestionnaire,
                'Heading.QuestionnaireSendFailed',
              )
        }
        failureDescription={translateWithNamespace(
          TranslationNamespace.DeveloperQuestionnaire,
          'Message.PleaseTryAgain',
        )}
        retryLabel={translateWithNamespace(TranslationNamespace.Error, 'Action.FailedToLoadPage')}
        failureFooter={{
          onBack: acceptFailureReason === 'hostSubmit' ? undefined : handleDismissAcceptFailure,
          isExitDisabled: isRetryingAccept,
        }}
        isFooterInline
      />
    );
  } else if (hasProposedPreviewFailed) {
    proposalContent = (
      <StepLoadFallback
        hasFailed
        isRetrying={isProposedPreviewPending}
        failureReason='proposalPreviewLoad'
        onRetry={retryProposedPreview}
        onCancel={handleCancel}
        failureTitle={translateWithNamespace(
          TranslationNamespace.DeveloperQuestionnaire,
          'Heading.PreviewFailedToLoad',
        )}
        failureFooter={{
          onBack: handleBack,
          // Without the preview, the creator can still answer from their own draft.
          secondaryActions: [
            {
              label: translateWithNamespace(
                TranslationNamespace.DeveloperQuestionnaire,
                'Action.StartQuestionnaire',
              ),
              onClick: handleStart,
            },
          ],
        }}
        isFooterInline
      />
    );
  }

  const isProposalSteps = stepsMode !== 'regular';
  const stepper = (
    <QuestionnaireStepperV2
      key={stepperKey}
      universeId={universeId}
      attemptId={attemptId}
      entryPoint={entryPoint}
      layout='Embedded'
      onComplete={handleCompleted}
      onCancel={handleCancel}
      onBackFromFirstStep={isProposalSteps ? handleBackToProposal : handleBack}
      onBusyChange={handleStepperBusyChange}
      telemetryParameters={telemetryParameters}
      onStepViewed={handleStepperStepViewed}
      onGuidanceToggled={handleGuidanceToggled}
      // Editing the proposal skips Game details unless the experience still needs them.
      gameDetails={stepsMode === 'edit' && isGameDetailsSkipped ? undefined : gameDetails}
      submitAction={submitAction}
      canSkipAgeVerification={canSkipAgeVerification}
      isHidden={isLeaving}
      proposalNotice={
        stepsMode === 'edit' && !hasResetProposal ? (
          <ProposalNotice
            submittedUtc={proposal?.submittedUtc}
            onReset={handleReset}
            isResetting={proposalOperation === 'reset'}
          />
        ) : undefined
      }
    />
  );

  // Only the saved answers failing gets its own copy; the steps never open without them.
  const isAnswersFailure = !isQuestionnaireMissing;
  // A waiting proposal opens instead of the steps.
  const opensOnSteps = !isProposalEnabled || (!isProposalLoading && !loadedProposal);
  // The stepper waits for its steps and for the moderation warning above it.
  const loadingSteps =
    questionnaireData && !isDetailedGuidelinesLoading && opensOnSteps ? initialSteps : undefined;
  let content = (
    <QuestionnaireStepFailureProvider value={loadFailureContext}>
      <StepLoadFallback
        hasFailed={hasLoadFailed}
        isRetrying={isRetryingLoad}
        failureReason={isAnswersFailure ? 'answersLoad' : 'questionnaireLoad'}
        onRetry={handleRetryLoad}
        onCancel={handleCancel}
        failureTitle={
          isAnswersFailure
            ? translateWithNamespace(
                TranslationNamespace.DeveloperQuestionnaire,
                'Heading.SavedAnswersFailedToLoad',
              )
            : undefined
        }
        skeleton={
          <>
            {loadingSteps && <ModerationFeedbackAlert universeId={universeId} />}
            <QuestionnaireStepsSkeleton steps={loadingSteps} />
          </>
        }
        loadingHeader={<EmbeddedQuestionnaireHeader />}
        loadingFooter={{ onBack: handleBack }}
        isFooterInline
      />
    </QuestionnaireStepFailureProvider>
  );
  if (isStepperVisible) {
    content =
      view === 'proposal' ? (
        <QuestionnaireStepFailureProvider value={proposalFailureContext}>
          {proposalContent}
        </QuestionnaireStepFailureProvider>
      ) : (
        stepper
      );
  }

  return (
    <>
      {isLeaving && <PageLoading />}
      {/* Hidden rather than unmounted, so a failed exit returns to the same view and logs nothing. */}
      <div className={isLeaving ? 'hidden' : 'height-full'} inert={proposalOperation === 'reset'}>
        {content}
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
  TranslationNamespace.Publishing,
]);

/** The V2 publishing questionnaire: opens on the steps, with explicit inputs and no route effects. */
const PublishingQuestionnaireV2: FunctionComponent<TPublishingQuestionnaireProps> = (props) => (
  <TranslatedPublishingQuestionnaireV2Flow key={props.universeId} {...props} />
);

export default PublishingQuestionnaireV2;
