import React, { type FunctionComponent, type ReactNode, useCallback, useState } from 'react';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import FacialAgeEstimation from '../age-verification/FacialAgeEstimation';
import ExperienceCard, { ExperienceCardVariant } from '../configuration/ExperienceCard';
import GameDetailsDialog from '../game-details/GameDetailsDialog';
import type { TPublishingFlow } from '../hooks/usePublishingFlow';
import InviteDialog from '../invite/InviteDialog';
import PublishingErrorAlert from '../PublishingErrorAlert';
import PublishStatusActionList from '../status/PublishStatusActionList';
import UnpublishedExperience from '../UnpublishedExperience';

type TCreatorHubPublishingViewProps = {
  flow: TPublishingFlow;
};

const noop = () => {};

const CreatorHubPublishingView: FunctionComponent<TCreatorHubPublishingViewProps> = ({ flow }) => {
  const { state, actions, status, configuration, gameDetails, invite } = flow;
  const [isInviteOperationPending, setIsInviteOperationPending] = useState(false);

  const handleGameDetailsOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        actions.closeGameDetails();
      }
    },
    [actions],
  );

  const handleInviteOpenChange = useCallback(
    (open: boolean) => {
      if (!open && !isInviteOperationPending) {
        actions.cancelInviteToPlaytest();
      }
    },
    [actions, isInviteOperationPending],
  );

  const handleInviteOperationStarted = useCallback(() => {
    setIsInviteOperationPending(true);
    actions.inviteOperationStarted();
  }, [actions]);

  const handleInviteOperationCompleted = useCallback(
    (operationStatus: TPublishingOperationStatus) => {
      setIsInviteOperationPending(false);
      actions.inviteOperationCompleted(operationStatus);
    },
    [actions],
  );

  let baseView: ReactNode;
  if (state.step === 'ageVerification') {
    baseView = (
      <FacialAgeEstimation
        onBack={actions.backFromAgeVerification}
        onContinue={actions.continueAgeVerification}
        isLoading={configuration.isAgeVerificationPolling || configuration.isPublishing}
        isAgeVerificationBlocked={configuration.isAgeVerificationBlocked}
        publishErrorKey={configuration.publishErrorKey}
      />
    );
  } else if (state.step === 'configuring') {
    baseView = (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        hideSelectedIndicator
        publishErrorKey={configuration.publishErrorKey}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
      />
    );
  } else if (status.isUnpublished) {
    baseView = <UnpublishedExperience onOpenStudio={actions.openStudio} />;
  } else {
    baseView = (
      <div className='flex max-width-[800px] flex-col gap-xxlarge '>
        {configuration.publishErrorKey !== undefined && (
          <PublishingErrorAlert translationKey={configuration.publishErrorKey} />
        )}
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
          isPublishing={configuration.isPublishing}
          size='Large'
          canInvitePlaytesters={status.canInvitePlaytesters}
          isAgeEstimationVerified={status.isAgeEstimationVerified}
          isGroupOwned={status.isGroupOwned}
          onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
          onManagePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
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
      {invite !== undefined ? (
        <InviteDialog
          {...invite}
          open={state.step === 'invite'}
          onOpenChange={handleInviteOpenChange}
          hasCloseAffordance={!isInviteOperationPending}
          onCancel={actions.cancelInviteToPlaytest}
          onShareStart={handleInviteOperationStarted}
          onShareComplete={handleInviteOperationCompleted}
        />
      ) : undefined}
    </>
  );
};

export default CreatorHubPublishingView;
