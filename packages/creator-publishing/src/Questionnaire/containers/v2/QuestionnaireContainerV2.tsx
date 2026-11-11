import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import { getResponseFromError } from '../../clients/getResponseFromError';
import FailureView from '../../components/shared/FailureView';
import PageLoading from '../../components/shared/PageLoading';
import { EDIT_REFUSED_TOAST_TITLE } from '../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../contexts/QuestionnaireHostContext';
import useModeratorProposal from '../../hooks/useModeratorProposal';
import useQuestionnaireAttemptTiming from '../../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireTelemetryLogger from '../../hooks/useQuestionnaireTelemetryLogger';
import useQuestionnaireToast from '../../hooks/useQuestionnaireToast';
import {
  getAdditionalQuestionnaireAnswersQueryKeyPrefix,
  getAnswersByUniverseIdQueryKey,
  useAnswers,
  useDetailedGuidelinesV2,
  useLatestQuestionnaireId,
  useMetadataStatus,
  useQuestionnaire,
  useQuestionnairePublishStatusList,
  useSaveAnswers,
} from '../../utils/queries';
import {
  getOrCreateQuestionnaireAttemptId,
  getQuestionnaireEntryPoint,
  logModAssistChoiceClicked,
  logModAssistReviewShown,
  type ModAssistChoice,
  type ModAssistEventContext,
} from '../../utils/questionnaireEvents';
import QuestionnaireOverviewV2 from './QuestionnaireOverviewV2';
import QuestionnaireStepperV2 from './stepper/QuestionnaireStepperV2';

interface QuestionnaireContainerV2Props {
  universeId: number;
  enableProposedIarcQuestionnaire?: boolean;
}

enum ViewState {
  Overview,
  Stepper,
}

const ACCEPT_QUESTIONNAIRE_POLL_INTERVAL_MS = 10_000;
const ACCEPT_QUESTIONNAIRE_ACCEPTED_STATES = ['pending'];

const QuestionnaireContainerV2: FunctionComponent<
  React.PropsWithChildren<QuestionnaireContainerV2Props>
> = ({ universeId, enableProposedIarcQuestionnaire = false }) => {
  const router = useRouter();
  const [viewState, setViewState] = useState<ViewState>(ViewState.Overview);
  const [showSubmissionSuccessAlert, setShowSubmissionSuccessAlert] = useState(false);
  const [hasAcceptedProposedQuestionnaire, setHasAcceptedProposedQuestionnaire] = useState(false);
  const { translate } = useTranslation();
  const { showToastError, showToastSuccess } = useQuestionnaireToast();

  const host = useQuestionnaireHost();
  const { locale } = useLocalization();
  const explicitEntryPoint =
    typeof router.query.entryPoint === 'string' ? router.query.entryPoint : undefined;

  const {
    data: questionnaireIdData,
    isLoading: isLatestQuestionnaireIdLoading,
    isError: isLatestQuestionnaireIdError,
  } = useLatestQuestionnaireId(universeId);
  const questionnaireId = questionnaireIdData?.questionnaireId;
  const queryClient = useQueryClient();
  const [isEditingProposedQuestionnaire, setIsEditingProposedQuestionnaire] = useState(false);
  const [isEditRefused, setIsEditRefused] = useState(false);
  const isOverEighteenQuestionnaire = questionnaireIdData?.isOverEighteenQuestionnaire ?? true;
  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
  });
  const {
    proposal,
    isLoading: isProposalLoading,
    acceptProposal,
    copyProposalToDraft,
    isAccepting: isAcceptingProposedQuestionnaire,
    isCopying: isSavingProposedResponse,
  } = useModeratorProposal(universeId, { enabled: enableProposedIarcQuestionnaire });
  const { mutateAsync: saveAnswers } = useSaveAnswers(universeId);
  const telemetryLogger = useQuestionnaireTelemetryLogger();

  // Mod-assist outcome events are built from the proposed questionnaire rather than the funnel
  // attempt context: Shown fires before any click, Accept never opens the stepper, and the
  // Edit / start choices mint the attempt ID themselves (see `logModAssistChoiceWithAttempt`).
  const proposedMainQuestionnaireId = proposal?.mainQuestionnaireId;
  const getModAssistEventContext = useCallback((): ModAssistEventContext | undefined => {
    if (!proposedMainQuestionnaireId) {
      return undefined;
    }
    return {
      entryPoint: getQuestionnaireEntryPoint(explicitEntryPoint),
      isOverEighteen: isOverEighteenQuestionnaire,
      locale,
      questionnaireId: proposedMainQuestionnaireId,
      universeId,
    };
  }, [
    explicitEntryPoint,
    isOverEighteenQuestionnaire,
    locale,
    proposedMainQuestionnaireId,
    universeId,
  ]);

  // `attempt_id` present on a choice event means the attempt began: the U18 start click mints
  // and the stepper opens in the same synchronous burst, and the Edit choice mints only after
  // the edit-seed save succeeds — so an `edit` event with NO `attempt_id` is exactly the
  // save-failure rate, and nothing is ever minted early enough to need a rollback. The pending
  // ref hands the minted ID to the shared start handler for the pass-down (it matters when
  // localStorage is unavailable and the ID can't be read back). Accept never mints (no
  // stepper, no attempt); Shown can't (no click yet).
  const pendingModAssistAttemptRef = useRef<string | null>(null);

  // Fires the choice with no attempt ID: Accept (never has an attempt), a failed edit-seed
  // save (the save-failure signal), and the unreachable unresolved-questionnaire edge.
  const logModAssistChoice = useCallback(
    (choice: ModAssistChoice) => {
      const context = getModAssistEventContext();
      if (context) {
        logModAssistChoiceClicked(telemetryLogger, context, choice);
      }
    },
    [getModAssistEventContext, telemetryLogger],
  );

  // Mints (or resumes) the attempt ID, stashes it for the start handler's pass-down, and fires
  // the choice carrying it. Call only when the stepper is about to open: the U18 start click
  // (start follows synchronously) or the edit handler after the seed save succeeds.
  const logModAssistChoiceWithAttempt = useCallback(
    (choice: ModAssistChoice) => {
      if (!questionnaireId) {
        logModAssistChoice(choice);
        return;
      }
      const context = getModAssistEventContext();
      if (!context) {
        return;
      }
      const choiceAttemptId = getOrCreateQuestionnaireAttemptId(universeId, questionnaireId);
      pendingModAssistAttemptRef.current = choiceAttemptId;
      logModAssistChoiceClicked(
        telemetryLogger,
        { ...context, attemptId: choiceAttemptId },
        choice,
      );
    },
    [getModAssistEventContext, logModAssistChoice, questionnaireId, telemetryLogger, universeId],
  );

  // The overview unmounts while the stepper is open, so a per-mount guard below this boundary
  // would re-fire Shown on every Edit → cancel → back. The container survives view-state
  // switches, so keying the guard by proposal ID dedupes same-proposal remounts while a
  // genuinely new proposal (new ID, same universe) still fires.
  const modAssistReviewShownForRef = useRef<string | undefined>(undefined);

  const handleModAssistReviewShown = useCallback(() => {
    const context = getModAssistEventContext();
    if (!context || modAssistReviewShownForRef.current === context.questionnaireId) {
      return;
    }
    modAssistReviewShownForRef.current = context.questionnaireId;
    logModAssistReviewShown(telemetryLogger, context);
  }, [getModAssistEventContext, telemetryLogger]);

  const { isLoading: isQuestionnaireLoading, isError: isQuestionnaireError } = useQuestionnaire(
    questionnaireId,
    locale,
  );
  const { isLoading: isAnswerLoading } = useAnswers(universeId);

  useQuestionnaireAttemptTiming(universeId, questionnaireId, viewState === ViewState.Stepper);

  // Unused here on purpose: these drive banners the overview renders *above* the heading, so
  // resolving them after first paint shifts the page down. Deduped by key for the overview.
  const { isLoading: isDetailedGuidelinesLoading } = useDetailedGuidelinesV2(universeId);
  const { isLoading: isMetadataStatusLoading } = useMetadataStatus(universeId);
  const { isLoading: isPublishStatusLoading } = useQuestionnairePublishStatusList(universeId);

  const handleStartQuestionnaire = useCallback(() => {
    // A mod-assist Edit (seed saved) / U18 start choice mints the attempt ID just before this
    // call so its choice event correlates with this start; the regular Get-a-Rating path has
    // no pending ID and mints as usual. Cleared on read so the ID can't leak to a later start.
    const pendingAttemptId = pendingModAssistAttemptRef.current;
    pendingModAssistAttemptRef.current = null;
    startAttempt({
      attemptId: pendingAttemptId ?? undefined,
      onStarted: () => {
        setShowSubmissionSuccessAlert(false);
        setViewState(ViewState.Stepper);
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      },
    });
  }, [startAttempt, host.scrollContainerId]);

  // The save mutation's pending flag clears the moment the save resolves, but the edit handler
  // then awaits two query invalidations before opening the stepper. This ref spans the whole
  // handler so a click in that post-save window can't log a duplicate edit choice or re-save.
  const isEditProposedInFlightRef = useRef(false);

  const handleEditProposedQuestionnaire = useCallback(async () => {
    // The button swaps to a spinner but stays clickable, so a fast double-click would
    // otherwise run the save twice (and later log two choice events for one intent).
    if (isSavingProposedResponse || isEditProposedInFlightRef.current) {
      return;
    }
    isEditProposedInFlightRef.current = true;
    try {
      await copyProposalToDraft();
      // The seed saved and the drafts refreshed: the choice is confirmed and the stepper opens
      // next, so mint and fire as one synchronous sequence with the start — `attempt_id`
      // present ⟺ the attempt began with that same ID. (A hang inside the copy therefore means
      // no event at all: acceptable, a hang is not a creator decision.)
      logModAssistChoiceWithAttempt('edit');
      setIsEditingProposedQuestionnaire(true);
      handleStartQuestionnaire();
    } catch (error) {
      // The copy never completed, so no attempt exists: fire the choice with no `attempt_id` —
      // those rows ARE the edit save-failure rate — and mint nothing, leaving any resumed
      // attempt's stored ID untouched.
      logModAssistChoice('edit');
      const status = getResponseFromError(error)?.status;
      // The server refuses this creator's Edit; a 5xx may pass on a retry.
      if (status === 409 || status === 404) {
        setIsEditRefused(true);
        showToastError(EDIT_REFUSED_TOAST_TITLE, '');
      } else {
        showToastError(translate('Error.Unexpected'), translate('Message.PleaseTryAgain'));
      }
    } finally {
      isEditProposedInFlightRef.current = false;
    }
  }, [
    copyProposalToDraft,
    handleStartQuestionnaire,
    isSavingProposedResponse,
    logModAssistChoice,
    logModAssistChoiceWithAttempt,
    showToastError,
    translate,
  ]);

  const handleResetProposedQuestionnaire = useCallback(
    async ({
      mainQuestionnaireId,
      additionalQuestionnaireId,
    }: {
      mainQuestionnaireId: string;
      additionalQuestionnaireId?: string;
    }) => {
      try {
        const resetRequests = [saveAnswers({ questionnaireId: mainQuestionnaireId, answers: [] })];
        if (additionalQuestionnaireId) {
          resetRequests.push(
            saveAnswers({ questionnaireId: additionalQuestionnaireId, answers: [] }),
          );
        }
        await Promise.all(resetRequests);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getAnswersByUniverseIdQueryKey(universeId) }),
          queryClient.invalidateQueries({
            queryKey: getAdditionalQuestionnaireAnswersQueryKeyPrefix(),
          }),
        ]);
        // This hides the banner, since you're not really editing the proposed one anymore
        setIsEditingProposedQuestionnaire(false);
        return true;
      } catch {
        showToastError(translate('Error.Unexpected'), '');
        return false;
      }
    },
    [queryClient, saveAnswers, showToastError, translate, universeId],
  );

  const handleAcceptProposedQuestionnaire = useCallback(async () => {
    // Guard before logging: the button swaps to a spinner but stays clickable, so a fast
    // double-click would otherwise emit two choice events for one intent. `isAccepting` spans
    // the publish and the status poll, so it covers the whole flow.
    if (isAcceptingProposedQuestionnaire) {
      return;
    }
    logModAssistChoice('accept');
    // Waits for pending only, since the tables stay blank until then.
    const outcome = await acceptProposal({
      intervalMs: ACCEPT_QUESTIONNAIRE_POLL_INTERVAL_MS,
      acceptedStates: ACCEPT_QUESTIONNAIRE_ACCEPTED_STATES,
    }).catch(() => 'failed' as const);
    if (outcome === 'failed') {
      showToastError(translate('Error.Unexpected'), translate('Message.PleaseTryAgain'));
      return;
    }
    setHasAcceptedProposedQuestionnaire(true);
    // A timeout still published, so it shows success too.
    showToastSuccess(false);
  }, [
    acceptProposal,
    isAcceptingProposedQuestionnaire,
    logModAssistChoice,
    showToastError,
    showToastSuccess,
    translate,
  ]);

  const proposedSubmissionQuestionnaireIds = useMemo(
    () =>
      proposal && {
        mainQuestionnaireId: proposal.mainQuestionnaireId,
        additionalQuestionnaireId: proposal.additionalQuestionnaireId,
      },
    [proposal],
  );

  const handleCancelQuestionnaire = () => {
    setIsEditingProposedQuestionnaire(false);
    setViewState(ViewState.Overview);
    setShowSubmissionSuccessAlert(false);
  };

  const handleCompleteQuestionnaire = () => {
    setIsEditingProposedQuestionnaire(false);
    completeAttempt();
    setViewState(ViewState.Overview);
    setShowSubmissionSuccessAlert(true);
  };

  if (
    isLatestQuestionnaireIdLoading ||
    isAnswerLoading ||
    isQuestionnaireLoading ||
    isDetailedGuidelinesLoading ||
    isProposalLoading ||
    isMetadataStatusLoading ||
    isPublishStatusLoading ||
    !host.isHostReady
  ) {
    return <PageLoading />;
  }

  if (isLatestQuestionnaireIdError || isQuestionnaireError) {
    return (
      <FailureView
        message={translate('Message.FailedToLoadPage')}
        onReload={() => window.location.reload()}
      />
    );
  }

  if (viewState === ViewState.Stepper) {
    return (
      <QuestionnaireStepperV2
        universeId={universeId}
        attemptId={attemptId}
        entryPoint={entryPoint}
        onComplete={handleCompleteQuestionnaire}
        onCancel={handleCancelQuestionnaire}
        isEditingProposedQuestionnaire={isEditingProposedQuestionnaire}
        proposedSubmissionDate={proposal?.submittedUtc}
        onResetProposedQuestionnaire={handleResetProposedQuestionnaire}
      />
    );
  }

  return (
    <QuestionnaireOverviewV2
      universeId={universeId}
      onStartQuestionnaire={handleStartQuestionnaire}
      showSubmissionSuccessAlert={showSubmissionSuccessAlert}
      onDismissSubmissionSuccessAlert={() => setShowSubmissionSuccessAlert(false)}
      onAcceptProposedQuestionnaire={handleAcceptProposedQuestionnaire}
      onEditProposedQuestionnaire={handleEditProposedQuestionnaire}
      onModAssistChoiceClicked={logModAssistChoiceWithAttempt}
      onModAssistReviewShown={handleModAssistReviewShown}
      isAcceptingProposedQuestionnaire={isAcceptingProposedQuestionnaire}
      hasAcceptedProposedQuestionnaire={hasAcceptedProposedQuestionnaire}
      isEditingProposedQuestionnaire={isSavingProposedResponse}
      isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
      canEditProposedQuestionnaire={isOverEighteenQuestionnaire && !isEditRefused}
      enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
      proposedSubmissionQuestionnaireIds={proposedSubmissionQuestionnaireIds}
    />
  );
};

export default withTranslation(QuestionnaireContainerV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
