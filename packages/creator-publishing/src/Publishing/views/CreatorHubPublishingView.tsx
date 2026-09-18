import React, { type FunctionComponent, type ReactNode, useCallback, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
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
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');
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
        <Dialog
          open={state.step === 'invite'}
          onOpenChange={handleInviteOpenChange}
          size='Large'
          isModal
          hasCloseAffordance={!isInviteOperationPending}
          closeLabel={translate('Action.Close')}>
          <DialogContent className='width-full'>
            <DialogTitle hidden>
              <Translate namespace='CreatorDashboard.Publishing' translationKey='Heading.Invite' />
            </DialogTitle>
            <Invite
              {...invite}
              onCancel={actions.cancelInviteToPlaytest}
              onShareStart={handleInviteOperationStarted}
              onShareComplete={handleInviteOperationCompleted}
            />
          </DialogContent>
        </Dialog>
      ) : undefined}
    </>
  );
};

export default CreatorHubPublishingView;
