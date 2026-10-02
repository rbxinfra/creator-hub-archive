import React, { type FunctionComponent, type ReactNode, useCallback, useState } from 'react';
import { Card } from '@rbx/foundation-ui';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import FacialAgeEstimation from '../age-verification/FacialAgeEstimation';
import { usePublishing, type TPublishingStep } from '../contexts/PublishingContext';
import { usePublishingData } from '../contexts/PublishingDataContext';
import GameDetailsDialog from '../game-details/GameDetailsDialog';
import InviteDialog from '../invite/InviteDialog';
import PublishingErrorAlert from '../PublishingErrorAlert';
import PublishStatusActionList from '../status/PublishStatusActionList';
import PublishStatusSummary from '../status/PublishStatusSummary';
import UnpublishedExperience from '../UnpublishedExperience';
import PublishingQuestionnaireDialog from './PublishingQuestionnaireDialog';
import PublishingViewFadeIn, { type TPublishingViewDestination } from './PublishingViewFadeIn';

const noop = () => {};

type TCreatorHubPublishingDestination = Exclude<
  TPublishingViewDestination,
  'gameDetails' | 'invite' | 'questionnaire'
>;

const getCreatorHubPublishingDestination = (
  step: TPublishingStep,
  isUnpublished: boolean,
): TCreatorHubPublishingDestination => {
  switch (step) {
    case 'ageVerification':
      return 'ageVerification';
    case 'configuring':
    case 'questionnaire':
      // The questionnaire opens in a dialog over the yes/no question.
      return 'configuring';
    case 'status':
    case 'invite':
      return isUnpublished ? 'unpublished' : 'status';
  }

  const exhaustiveCheck: never = step;
  return exhaustiveCheck;
};

const CreatorHubPublishingView: FunctionComponent = () => {
  const { state, actions, status, configuration, gameDetails, invite, host } = usePublishing();
  const {
    universeId,
    groupId,
    isGroupMemberNotOwner = false,
    audienceReach = null,
  } = usePublishingData();
  const [isInviteOperationPending, setIsInviteOperationPending] = useState(false);
  const destination = getCreatorHubPublishingDestination(state.step, status.isUnpublished);

  const handleManageAccess = useCallback(() => {
    host.onManageAccess?.(status.isGroupOwned === true, configuration.isUnrated);
  }, [configuration.isUnrated, host, status.isGroupOwned]);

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
  if (destination === 'ageVerification') {
    baseView = (
      <FacialAgeEstimation
        onBack={actions.backFromAgeVerification}
        onContinue={actions.continueAgeVerification}
        isLoading={configuration.isAgeVerificationPolling || configuration.isPublishing}
        isAgeVerificationBlocked={configuration.isAgeVerificationBlocked}
        isInvitingEarlyTesters={configuration.isInvitingEarlyTesters}
        publishErrorKey={configuration.publishErrorKey}
      />
    );
  } else if (destination === 'configuring') {
    baseView = (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        actionsAlignment='Start'
        publishErrorKey={configuration.publishErrorKey}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
      />
    );
  } else if (destination === 'unpublished') {
    baseView = <UnpublishedExperience onOpenStudio={actions.openStudio} />;
  } else {
    baseView = (
      <div
        data-publishing-transition-content
        className='flex max-width-[800px] flex-col gap-xxlarge '>
        {configuration.publishErrorKey !== undefined && (
          <PublishingErrorAlert translationKey={configuration.publishErrorKey} />
        )}
        <Card variant='Emphasis' density='Default'>
          <PublishStatusSummary
            experience={configuration.experience}
            iconUrl={status.iconUrl}
            experienceUrl={status.experienceUrl}
            variant={status.variant}
            isPrivate={status.isPrivate}
            onEditDetails={actions.editGameDetails}
            onPlaytest={actions.onPlaytest}
            useCreatorHubStatusLayout
            onManageAccess={host.onManageAccess === undefined ? undefined : handleManageAccess}
          />
          {status.isPrivate && (
            <div className='padding-top-xxlarge'>
              <PublishStatusActionList
                isPrivate={status.isPrivate}
                hasPlaytesters={status.hasPlaytesters}
                isAllAges={status.isAllAges}
                isPublishing={configuration.isPublishing}
                size='Large'
                canInvitePlaytesters={status.canInvitePlaytesters}
                isAgeEstimationVerified={status.isAgeEstimationVerified}
                isGroupOwned={status.isGroupOwned}
                hideHeading
                onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
                onManagePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
                onPublishPublicly={actions.beginPublishing}
                onPromoteWithAds={actions.promoteWithAds}
                onReachPlayersUnder16={actions.reachPlayersUnder16}
              />
            </div>
          )}
        </Card>
        {host.renderAudienceReach?.({
          universeId,
          isPrivate: status.isPrivate,
          groupId,
          isGroupMemberNotOwner,
          audienceReach,
        })}
      </div>
    );
  }

  return (
    <>
      <PublishingViewFadeIn destination={destination} transition={host.viewTransition}>
        {baseView}
      </PublishingViewFadeIn>
      <GameDetailsDialog
        {...gameDetails.formProps}
        open={state.editor === 'gameDetails'}
        onOpenChange={handleGameDetailsOpenChange}
      />
      <PublishingQuestionnaireDialog open={state.step === 'questionnaire'} />
      {invite !== undefined ? (
        <InviteDialog
          {...invite}
          open={state.step === 'invite'}
          onOpenChange={handleInviteOpenChange}
          hasCloseAffordance={!isInviteOperationPending}
          onAddMoreCollaborators={actions.addMoreCollaborators}
          onCancel={actions.cancelInviteToPlaytest}
          onShareStart={handleInviteOperationStarted}
          onShareComplete={handleInviteOperationCompleted}
        />
      ) : undefined}
    </>
  );
};

export default CreatorHubPublishingView;
