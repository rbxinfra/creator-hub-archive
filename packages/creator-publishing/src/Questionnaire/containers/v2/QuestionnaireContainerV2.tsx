import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import FailureView from '../../components/shared/FailureView';
import PageLoading from '../../components/shared/PageLoading';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../contexts/QuestionnaireHostContext';
import useQuestionnaireAttemptTiming from '../../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../../hooks/useQuestionnaireFunnelAttempt';
import useQuestionnaireToast from '../../hooks/useQuestionnaireToast';
import {
  getAdditionalQuestionnaireAnswersQueryKeyPrefix,
  getAnswersByUniverseIdQueryKey,
  getDetailedGuidelinesV2QueryKey,
  getModeratorAssistanceQueryKey,
  getQuestionnairePublishStatusListQueryKey,
  useAnswers,
  useDetailedGuidelinesV2,
  useLatestQuestionnaireId,
  useLatestSubmission,
  useMetadataStatus,
  useModeratorAssistance,
  usePublishQuestionnaires,
  useQuestionnaire,
  useQuestionnairePublishStatusList,
  useSaveProposedResponse,
} from '../../utils/queries';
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

const QuestionnaireContainerV2: FunctionComponent<
  React.PropsWithChildren<QuestionnaireContainerV2Props>
> = ({ universeId, enableProposedIarcQuestionnaire = false }) => {
  const router = useRouter();
  const [viewState, setViewState] = useState<ViewState>(ViewState.Overview);
  const [showSubmissionSuccessAlert, setShowSubmissionSuccessAlert] = useState(false);
  const { translate } = useTranslation();
  const queryClient = useQueryClient();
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
  const { data: moderatorAssistance, isLoading: isModeratorAssistanceLoading } =
    useModeratorAssistance(universeId, {
      enabled: enableProposedIarcQuestionnaire,
    });
  const proposedMainQuestionnaireId = moderatorAssistance?.iarcQuestionnaireId;
  const proposedAdditionalQuestionnaireId = moderatorAssistance?.robloxQuestionnaireId;
  const hasSubmittedModeratorReview =
    moderatorAssistance?.status === 'awaiting_acceptance' &&
    !!proposedMainQuestionnaireId &&
    !!proposedAdditionalQuestionnaireId;
  const isOverEighteenQuestionnaire = questionnaireIdData?.isOverEighteenQuestionnaire ?? true;
  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
  });
  const { mutateAsync: publishQuestionnaires, isPending: isAcceptingProposedQuestionnaire } =
    usePublishQuestionnaires(universeId);
  const { mutateAsync: saveProposedResponse, isPending: isSavingProposedResponse } =
    useSaveProposedResponse(universeId);

  const { isLoading: isQuestionnaireLoading, isError: isQuestionnaireError } = useQuestionnaire(
    questionnaireId,
    locale,
  );
  const { isLoading: isAnswerLoading } = useAnswers(universeId);
  const { isLoading: isSubmissionLoading } = useLatestSubmission(universeId);

  useQuestionnaireAttemptTiming(universeId, questionnaireId, viewState === ViewState.Stepper);

  // Unused here on purpose: these drive banners the overview renders *above* the heading, so
  // resolving them after first paint shifts the page down. Deduped by key for the overview.
  const { isLoading: isDetailedGuidelinesLoading } = useDetailedGuidelinesV2(universeId);
  const { isLoading: isMetadataStatusLoading } = useMetadataStatus(universeId);
  const { isLoading: isPublishStatusLoading } = useQuestionnairePublishStatusList(universeId);

  const handleStartQuestionnaire = useCallback(() => {
    startAttempt({
      onStarted: () => {
        setShowSubmissionSuccessAlert(false);
        setViewState(ViewState.Stepper);
        document.getElementById(host.scrollContainerId)?.scrollTo(0, 0);
      },
    });
  }, [startAttempt, host.scrollContainerId]);

  const handleEditProposedQuestionnaire = useCallback(async () => {
    try {
      await saveProposedResponse();
      await queryClient.invalidateQueries({
        queryKey: getAnswersByUniverseIdQueryKey(universeId),
      });
      await queryClient.invalidateQueries({
        queryKey: getAdditionalQuestionnaireAnswersQueryKeyPrefix(),
      });
      handleStartQuestionnaire();
    } catch {
      showToastError(translate('Error.Unexpected'), translate('Message.PleaseTryAgain'));
    }
  }, [
    handleStartQuestionnaire,
    queryClient,
    saveProposedResponse,
    showToastError,
    translate,
    universeId,
  ]);

  const handleAcceptProposedQuestionnaire = useCallback(async () => {
    if (!proposedMainQuestionnaireId || !proposedAdditionalQuestionnaireId) {
      return;
    }

    try {
      await publishQuestionnaires({
        mainQuestionnaireId: proposedMainQuestionnaireId,
        additionalQuestionnaireId: proposedAdditionalQuestionnaireId,
        submissionState: 'Proposed',
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: getModeratorAssistanceQueryKey(universeId),
        }),
        queryClient.invalidateQueries({
          queryKey: getDetailedGuidelinesV2QueryKey(universeId),
        }),
        queryClient.invalidateQueries({
          queryKey: getQuestionnairePublishStatusListQueryKey(universeId),
        }),
      ]);
      showToastSuccess(false);
    } catch {
      showToastError(translate('Error.Unexpected'), translate('Message.PleaseTryAgain'));
    }
  }, [
    proposedAdditionalQuestionnaireId,
    proposedMainQuestionnaireId,
    publishQuestionnaires,
    queryClient,
    showToastError,
    showToastSuccess,
    translate,
    universeId,
  ]);

  const proposedSubmissionQuestionnaireIds = useMemo(() => {
    if (
      !hasSubmittedModeratorReview ||
      !proposedMainQuestionnaireId ||
      !proposedAdditionalQuestionnaireId
    ) {
      return undefined;
    }

    return {
      mainQuestionnaireId: proposedMainQuestionnaireId,
      additionalQuestionnaireId: proposedAdditionalQuestionnaireId,
    };
  }, [hasSubmittedModeratorReview, proposedAdditionalQuestionnaireId, proposedMainQuestionnaireId]);

  const handleCancelQuestionnaire = () => {
    setViewState(ViewState.Overview);
    setShowSubmissionSuccessAlert(false);
  };

  const handleCompleteQuestionnaire = () => {
    completeAttempt();
    setViewState(ViewState.Overview);
    setShowSubmissionSuccessAlert(true);
  };

  if (
    isLatestQuestionnaireIdLoading ||
    isAnswerLoading ||
    isSubmissionLoading ||
    isQuestionnaireLoading ||
    isDetailedGuidelinesLoading ||
    isModeratorAssistanceLoading ||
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
      isAcceptingProposedQuestionnaire={isAcceptingProposedQuestionnaire}
      isEditingProposedQuestionnaire={isSavingProposedResponse}
      isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
      enableProposedIarcQuestionnaire={enableProposedIarcQuestionnaire}
      proposedSubmissionDate={moderatorAssistance?.submittedUtc}
      proposedSubmissionQuestionnaireIds={proposedSubmissionQuestionnaireIds}
    />
  );
};

export default withTranslation(QuestionnaireContainerV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
