import React, {
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { useTranslation } from '@rbx/intl';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import {
  PublishingAction,
  PublishingDontShowAgainTreatment,
} from '../../telemetry/publishingEvents';
import { usePublishingTelemetry } from '../../telemetry/PublishingTelemetryContext';
import FacialAgeEstimation from '../age-verification/FacialAgeEstimation';
import type { TAgeVerificationMethod } from '../age-verification/getAgeVerificationUrl';
import { usePublishing, type TPublishingFlowState } from '../contexts/PublishingContext';
import GameDetailsForm from '../game-details/GameDetailsForm';
import { useGameDetailsStatus } from '../game-details/useGameDetailsComplete';
import Invite from '../invite/Invite';
import PublishStatus from '../status/PublishStatus';
import PublishingQuestionnaireStep from './PublishingQuestionnaireStep';
import PublishingViewFadeIn, { type TPublishingViewDestination } from './PublishingViewFadeIn';

const noop = () => {};

type TStudioPublishingDestination = Exclude<TPublishingViewDestination, 'unpublished'>;

type TTranslateWithNamespace = ReturnType<typeof useTranslation>['translateWithNamespace'];

const getStudioPublishingDestination = (
  state: TPublishingFlowState,
  hasInviteData: boolean,
): TStudioPublishingDestination => {
  if (state.editor === 'gameDetails') {
    return 'gameDetails';
  }

  switch (state.step) {
    case 'invite':
      return hasInviteData ? 'invite' : 'status';
    case 'configuring':
      return 'configuring';
    case 'questionnaire':
      return 'questionnaire';
    case 'ageVerification':
      return 'ageVerification';
    case 'status':
      return 'status';
  }

  const exhaustiveCheck: never = state.step;
  return exhaustiveCheck;
};

const getStudioPublishingTitle = (
  destination: TStudioPublishingDestination,
  translateWithNamespace: TTranslateWithNamespace,
  useStudioV2Layout: boolean,
  verificationMethod?: TAgeVerificationMethod,
) => {
  switch (destination) {
    case 'gameDetails':
      return translateWithNamespace('CreatorDashboard.Publishing', 'Heading.GameDetails');
    case 'invite':
      return translateWithNamespace('CreatorDashboard.Publishing', 'Heading.InviteEarlyTesters');
    case 'questionnaire':
      // The V2 questionnaire shows its own heading, so the window keeps the intro's title.
      return translateWithNamespace(
        'CreatorDashboard.DeveloperQuestionnaire',
        useStudioV2Layout ? 'Heading.Rating' : 'Heading.ContentQuestionnaire',
      );
    case 'configuring':
      return translateWithNamespace('CreatorDashboard.DeveloperQuestionnaire', 'Heading.Rating');
    case 'ageVerification':
      return translateWithNamespace(
        'CreatorDashboard.Publishing',
        verificationMethod === 'id'
          ? 'Heading.VerifyIdentityToReachMorePlayers'
          : 'Heading.FacialAgeEstimation',
      );
    case 'status':
      return useStudioV2Layout
        ? translateWithNamespace('CreatorDashboard.AudienceReach', 'Heading.ManageAudience')
        : translateWithNamespace('CreatorDashboard.ConfigureItem', 'Action.Publish');
  }

  const exhaustiveCheck: never = destination;
  return exhaustiveCheck;
};

const StudioPublishingView: FunctionComponent = () => {
  const { translateWithNamespace } = useTranslation();
  const { logActionClicked, logDontShowAgainImpression } = usePublishingTelemetry();
  const { state, actions, status, configuration, gameDetails, invite, host } = usePublishing();
  const hasLoggedDontShowAgainImpression = useRef(false);
  const { fulfillment: gameDetailsFulfillment, missingFields } = useGameDetailsStatus();
  const {
    doNotShowPublishingModalAgain,
    onDoNotShowPublishingModalAgain,
    onManageCollaborators,
    onTitleChanged,
    viewTransition,
    useStudioV2Layout,
  } = host;
  const destination = getStudioPublishingDestination(state, invite !== undefined);
  const title = getStudioPublishingTitle(
    destination,
    translateWithNamespace,
    useStudioV2Layout,
    configuration.verificationMethod,
  );
  const showDontShowPublishingModal = onDoNotShowPublishingModalAgain !== undefined;
  const handleDoNotShowPublishingModalAgain = useCallback(
    (nextValue: boolean) => {
      logActionClicked(PublishingAction.DontShowAgain, nextValue);
      onDoNotShowPublishingModalAgain?.(nextValue);
    },
    [logActionClicked, onDoNotShowPublishingModalAgain],
  );

  useEffect(() => {
    onTitleChanged(title);
  }, [onTitleChanged, title]);

  useEffect(() => {
    if (destination !== 'status' || !showDontShowPublishingModal) {
      hasLoggedDontShowAgainImpression.current = false;
      return;
    }
    if (hasLoggedDontShowAgainImpression.current) {
      return;
    }
    hasLoggedDontShowAgainImpression.current = true;
    logDontShowAgainImpression(PublishingDontShowAgainTreatment.ShowCheckbox);
  }, [destination, logDontShowAgainImpression, showDontShowPublishingModal]);

  let content: ReactNode;
  if (destination === 'gameDetails') {
    content = <GameDetailsForm {...gameDetails.formProps} />;
  } else if (destination === 'invite' && invite !== undefined) {
    content = (
      <Invite
        {...invite}
        onAddMoreCollaborators={actions.addMoreCollaborators}
        onManageCollaborators={onManageCollaborators}
        onCancel={actions.cancelInviteToPlaytest}
        onShareStart={actions.inviteOperationStarted}
        onShareComplete={actions.inviteOperationCompleted}
      />
    );
  } else if (destination === 'ageVerification') {
    content = (
      <FacialAgeEstimation
        onBack={actions.backFromAgeVerification}
        onContinue={actions.continueAgeVerification}
        onRetry={configuration.canRetryAgeVerification ? actions.retryAgeVerification : undefined}
        isLoading={configuration.isAgeVerificationPolling || configuration.isPublishing}
        isAgeVerificationBlocked={configuration.isAgeVerificationBlocked}
        isInvitingEarlyTesters={configuration.isInvitingEarlyTesters}
        publishErrorKey={configuration.publishErrorKey}
        verificationMethod={configuration.verificationMethod}
        verificationQrUrl={configuration.verificationQrUrl}
        verificationSessionFailed={configuration.verificationSessionFailed}
        isWwwFallback={configuration.isWwwFallback}
        useStudioV2Layout={useStudioV2Layout}
      />
    );
  } else if (destination === 'questionnaire') {
    content = <PublishingQuestionnaireStep />;
  } else if (destination === 'configuring') {
    content = (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        usePublishOnRobloxLabel
        publishErrorKey={configuration.publishErrorKey}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
        useStudioV2Layout={useStudioV2Layout}
      />
    );
  } else {
    content = (
      <PublishStatus
        {...status}
        onClose={actions.close}
        onEditDetails={actions.editGameDetails}
        onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
        onManagePlaytesters={actions.managePlaytesters}
        onManageGroupPlaytesters={actions.manageGroupPlaytesters}
        onPublishPublicly={actions.beginPublishing}
        onPromoteWithAds={actions.promoteWithAds}
        onReachPlayersUnder16={actions.reachPlayersUnder16}
        onManageReach={actions.manageReach}
        onPlaytest={actions.onPlaytest}
        doNotShowPublishingModalAgain={
          showDontShowPublishingModal ? doNotShowPublishingModalAgain : false
        }
        onDoNotShowPublishingModalAgain={
          showDontShowPublishingModal ? handleDoNotShowPublishingModalAgain : undefined
        }
        gameDetailsFulfillment={gameDetailsFulfillment}
        missingGameDetails={missingFields}
        gameDetailsFormProps={gameDetails.formProps}
        isPublishing={configuration.isPublishing}
        publishErrorKey={configuration.publishErrorKey}
        useStudioV2Layout={useStudioV2Layout}
      />
    );
  }

  return (
    <PublishingViewFadeIn destination={destination} transition={viewTransition}>
      {content}
    </PublishingViewFadeIn>
  );
};

export default StudioPublishingView;
