import React, { type FunctionComponent, useEffect } from 'react';
import { useTranslation } from '@rbx/intl';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import FacialAgeEstimation from '../age-verification/FacialAgeEstimation';
import GameDetailsForm from '../game-details/GameDetailsForm';
import type { TPublishingFlow } from '../hooks/usePublishingFlow';
import Invite from '../invite/Invite';
import PublishStatus from '../status/PublishStatus';

type TStudioPublishingViewProps = {
  flow: TPublishingFlow;
};

const noop = () => {};

const StudioPublishingView: FunctionComponent<TStudioPublishingViewProps> = ({ flow }) => {
  const { translateWithNamespace } = useTranslation();
  const { state, actions, status, configuration, gameDetails, invite, host } = flow;
  const { onTitleChanged } = host;
  const title =
    state.editor === 'gameDetails'
      ? translateWithNamespace('CreatorDashboard.Publishing', 'Heading.GameDetails')
      : state.step === 'invite' && invite !== undefined
        ? translateWithNamespace('CreatorDashboard.Publishing', 'Heading.InviteEarlyTesters')
        : state.step === 'configuring'
          ? translateWithNamespace('CreatorDashboard.DeveloperQuestionnaire', 'Heading.Rating')
          : state.step === 'ageVerification'
            ? translateWithNamespace('CreatorDashboard.Publishing', 'Heading.FacialAgeEstimation')
            : translateWithNamespace('CreatorDashboard.ConfigureItem', 'Action.Publish');

  useEffect(() => {
    onTitleChanged(title);
  }, [onTitleChanged, title]);

  if (state.editor === 'gameDetails') {
    return <GameDetailsForm {...gameDetails.formProps} />;
  }

  if (state.step === 'invite' && invite !== undefined) {
    return (
      <Invite
        {...invite}
        onCancel={actions.cancelInviteToPlaytest}
        onShareStart={actions.inviteOperationStarted}
        onShareComplete={actions.inviteOperationCompleted}
      />
    );
  }

  if (state.step === 'ageVerification') {
    return (
      <FacialAgeEstimation
        onBack={actions.backFromAgeVerification}
        onContinue={actions.continueAgeVerification}
        isLoading={configuration.isAgeVerificationPolling || configuration.isPublishing}
        isAgeVerificationBlocked={configuration.isAgeVerificationBlocked}
        publishErrorKey={configuration.publishErrorKey}
      />
    );
  }

  if (state.step === 'configuring') {
    return (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        publishErrorKey={configuration.publishErrorKey}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
      />
    );
  }

  return (
    <PublishStatus
      {...status}
      onClose={actions.close}
      onEditDetails={actions.editGameDetails}
      onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
      onManagePlaytesters={actions.managePlaytesters}
      onPublishPublicly={actions.beginPublishing}
      onPromoteWithAds={actions.promoteWithAds}
      onReachPlayersUnder16={actions.reachPlayersUnder16}
      onManageReach={actions.manageReach}
      onPlaytest={actions.onPlaytest}
      isPublishing={configuration.isPublishing}
      publishErrorKey={configuration.publishErrorKey}
    />
  );
};

export default StudioPublishingView;
