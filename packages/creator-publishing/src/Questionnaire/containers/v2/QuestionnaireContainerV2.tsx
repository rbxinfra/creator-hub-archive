import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/router';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import FailureView from '../../components/shared/FailureView';
import PageLoading from '../../components/shared/PageLoading';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useQuestionnaireHost } from '../../contexts/QuestionnaireHostContext';
import useQuestionnaireAttemptTiming from '../../hooks/useQuestionnaireAttemptTiming';
import useQuestionnaireFunnelAttempt from '../../hooks/useQuestionnaireFunnelAttempt';
import {
  useAnswers,
  useDetailedGuidelinesV2,
  useLatestQuestionnaireId,
  useLatestSubmission,
  useMetadataStatus,
  useQuestionnaire,
  useQuestionnairePublishStatusList,
} from '../../utils/queries';
import QuestionnaireOverviewV2 from './QuestionnaireOverviewV2';
import QuestionnaireStepperV2 from './stepper/QuestionnaireStepperV2';

interface QuestionnaireContainerV2Props {
  universeId: number;
}

enum ViewState {
  Overview,
  Stepper,
}

const QuestionnaireContainerV2: FunctionComponent<
  React.PropsWithChildren<QuestionnaireContainerV2Props>
> = ({ universeId }) => {
  const router = useRouter();
  const [viewState, setViewState] = useState<ViewState>(ViewState.Overview);
  const [showSubmissionSuccessAlert, setShowSubmissionSuccessAlert] = useState(false);
  const { translate } = useTranslation();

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
  const isOverEighteenQuestionnaire = questionnaireIdData?.isOverEighteenQuestionnaire ?? true;
  const { attemptId, completeAttempt, entryPoint, startAttempt } = useQuestionnaireFunnelAttempt({
    explicitEntryPoint,
    locale,
    questionnaireId,
    universeId,
  });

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
      isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
    />
  );
};

export default withTranslation(QuestionnaireContainerV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
