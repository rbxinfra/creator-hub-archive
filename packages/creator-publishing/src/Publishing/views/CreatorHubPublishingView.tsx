import React, { type FunctionComponent, type ReactNode, useCallback } from 'react';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import FacialAgeEstimation from '../age-verification/FacialAgeEstimation';
import ExperienceCard, { ExperienceCardVariant } from '../configuration/ExperienceCard';
import GameDetailsDialog from '../game-details/GameDetailsDialog';
import type { TPublishingFlow } from '../hooks/usePublishingFlow';
import Invite from '../invite/Invite';
import PublishStatusActionList from '../status/PublishStatusActionList';

type TCreatorHubPublishingViewProps = {
  flow: TPublishingFlow;
};

const noop = () => {};

const CreatorHubPublishingView: FunctionComponent<TCreatorHubPublishingViewProps> = ({ flow }) => {
  const { state, actions, status, configuration, gameDetails, invite } = flow;

  const handleGameDetailsOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        actions.closeGameDetails();
      }
    },
    [actions],
  );

  let baseView: ReactNode;
  if (state.step === 'invite' && invite !== undefined) {
    baseView = (
      <Invite
        {...invite}
        onCancel={actions.cancelInviteToPlaytest}
        onShareStart={actions.inviteOperationStarted}
        onShareComplete={actions.inviteOperationCompleted}
      />
    );
  } else if (state.step === 'ageVerification') {
    baseView = (
      <FacialAgeEstimation
        onBack={actions.backFromAgeVerification}
        onContinue={actions.continueAgeVerification}
        isPolling={configuration.isAgeVerificationPolling}
      />
    );
  } else if (state.step === 'configuring') {
    baseView = (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
      />
    );
  } else {
    baseView = (
      <div className='flex max-width-[640px] flex-col gap-xxlarge padding-large'>
        <ExperienceCard
          experience={configuration.experience}
          iconUrl={status.iconUrl}
          variant={ExperienceCardVariant.Web}
          publishStatusVariant={status.variant}
          onEdit={actions.editGameDetails}
        />
        <PublishStatusActionList
          isPrivate={status.isPrivate}
          hasPlaytesters={status.hasPlaytesters}
          isAllAges={status.isAllAges}
          onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
          onManagePlaytesters={actions.managePlaytesters}
          onPublishPublicly={actions.beginPublishing}
          onPromoteWithAds={actions.promoteWithAds}
          onReachPlayersUnder16={actions.reachPlayersUnder16}
        />
      </div>
    );
  }

  return (
    <>
      {baseView}
      <GameDetailsDialog
        {...gameDetails.formProps}
        open={state.editor === 'gameDetails'}
        onOpenChange={handleGameDetailsOpenChange}
      />
    </>
  );
};

export default CreatorHubPublishingView;
