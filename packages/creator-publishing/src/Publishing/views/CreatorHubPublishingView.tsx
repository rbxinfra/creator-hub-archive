import React, { type FunctionComponent, type ReactNode, useCallback, useState } from 'react';
import {
  AudienceReachNoticeKeyEnum,
  UniverseAudienceReachEnum,
} from '@rbx/client-core-content-api/v1';
import { Card } from '@rbx/foundation-ui';
import PageLoading from '../../Questionnaire/components/shared/PageLoading';
import QuestionnaireIntro from '../../Questionnaire/QuestionnaireIntro';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import AgeVerificationDialog from '../age-verification/AgeVerificationDialog';
import {
  usePublishing,
  type TPublishingAudienceReachSlots,
  type TPublishingQuestionnairePurpose,
  type TPublishingStep,
} from '../contexts/PublishingContext';
import { usePublishingData } from '../contexts/PublishingDataContext';
import GameDetailsDialog from '../game-details/GameDetailsDialog';
import GameDetailsForm from '../game-details/GameDetailsForm';
import { useGameDetailsStatus } from '../game-details/useGameDetailsComplete';
import useMissingGameDetailsSession from '../game-details/useMissingGameDetailsSession';
import type { TInviteShareSummary } from '../invite/Invite';
import InviteDialog from '../invite/InviteDialog';
import PublishingErrorAlert from '../PublishingErrorAlert';
import AddMetadataSubtitle from '../status/AddMetadataSubtitle';
import PublishingStatusSectionError from '../status/PublishingStatusSectionError';
import { PublishStatusVariant } from '../status/PublishStatus';
import PublishStatusActionList from '../status/PublishStatusActionList';
import PublishStatusSummary from '../status/PublishStatusSummary';
import UnpublishedExperience from '../UnpublishedExperience';
import { audienceReachToPublicStatusVariant } from '../utils/audienceUtils';
import PublishingQuestionnaireDialog from './PublishingQuestionnaireDialog';
import PublishingViewFadeIn, { type TPublishingViewDestination } from './PublishingViewFadeIn';

const noop = () => {};
const noopPlaytest: (experienceUrl: string) => void = () => {};

const isAudienceReachSlots = (
  value: ReactNode | TPublishingAudienceReachSlots,
): value is TPublishingAudienceReachSlots =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !React.isValidElement(value) &&
  'content' in value;

type TCreatorHubPublishingDestination = Exclude<
  TPublishingViewDestination,
  'gameDetails' | 'invite' | 'questionnaire'
>;

const getCreatorHubPublishingDestination = (
  step: TPublishingStep,
  isUnpublished: boolean,
  questionnairePurpose: TPublishingQuestionnairePurpose,
  ageVerificationBaseDestination: TCreatorHubPublishingDestination,
): TCreatorHubPublishingDestination => {
  switch (step) {
    case 'ageVerification':
      return ageVerificationBaseDestination;
    case 'questionnaire':
      // The questionnaire opens in a dialog over the yes/no question, or over the status view
      // (and its checklist) when it only rates content.
      if (questionnairePurpose === 'rating') {
        return isUnpublished ? 'unpublished' : 'status';
      }
      return 'configuring';
    case 'configuring':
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
    statusSectionError,
    retryStatusSection,
  } = usePublishingData();
  const { fulfillment: gameDetailsFulfillment, missingFields } = useGameDetailsStatus();
  const [settledGameDetailsUniverseId, setSettledGameDetailsUniverseId] = useState<number | null>(
    () => (gameDetailsFulfillment === 'pending' ? null : universeId),
  );
  if (gameDetailsFulfillment !== 'pending' && settledGameDetailsUniverseId !== universeId) {
    setSettledGameDetailsUniverseId(universeId);
  }
  const [isInviteOperationPending, setIsInviteOperationPending] = useState(false);
  const [hasDirtyGameDetailsFields, setHasDirtyGameDetailsFields] = useState(false);
  const destination = getCreatorHubPublishingDestination(
    state.step,
    status.isUnpublished,
    configuration.questionnairePurpose,
    configuration.ageVerificationBaseDestination,
  );
  // The age verification dialog shows its own errors, so the page under it doesn't repeat them.
  const basePublishErrorKey =
    state.step === 'ageVerification' ? undefined : configuration.publishErrorKey;
  const gameDetailsSession = useMissingGameDetailsSession({
    enabled: destination === 'status' && !status.isPrivate && statusSectionError === undefined,
    fulfillment: gameDetailsFulfillment,
    missingFields,
    isSaving: gameDetails.formProps.isSaving ?? false,
    hasSaveError:
      gameDetails.formProps.mediaError !== undefined ||
      gameDetails.formProps.submissionErrorKey !== undefined,
    closeOnError: true,
    hasUnsavedChanges:
      hasDirtyGameDetailsFields || gameDetails.formProps.hasUnsavedMediaChanges === true,
  });
  const showGameDetailsForm = gameDetailsSession !== null;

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

  const handleAgeVerificationOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        actions.backFromAgeVerification();
      }
    },
    [actions],
  );

  const handleInviteOperationStarted = useCallback(() => {
    setIsInviteOperationPending(true);
    actions.inviteOperationStarted();
  }, [actions]);

  const handleInviteOperationCompleted = useCallback(
    (operationStatus: TPublishingOperationStatus, summary: TInviteShareSummary) => {
      setIsInviteOperationPending(false);
      actions.inviteOperationCompleted(operationStatus, summary);
    },
    [actions],
  );

  const renderAudienceReachSection = (): TPublishingAudienceReachSlots => {
    const rendered = host.renderAudienceReach?.({
      universeId,
      isPrivate:
        statusSectionError === undefined
          ? status.isPrivate
          : audienceReach?.universeAudienceReach === UniverseAudienceReachEnum.Private,
      groupId,
      isGroupMemberNotOwner,
      audienceReach,
      onOpenQuestionnaire: actions.openQuestionnaireForRating,
      onOpenAgeVerification: actions.openAgeVerification,
      isAgeVerificationPolling: configuration.isAgeVerificationPolling,
      onOpenGameDetails: actions.editGameDetails,
      gameDetailsFulfillment,
    });

    if (rendered === undefined || rendered === null) {
      return { content: null };
    }
    if (isAudienceReachSlots(rendered)) {
      return rendered;
    }
    return { content: rendered };
  };

  const universeAudienceReach = audienceReach?.universeAudienceReach;
  const isRestricted =
    audienceReach?.notices?.some(({ key }) => key === AudienceReachNoticeKeyEnum.Restricted) ===
    true;
  const statusSummaryVariant =
    universeAudienceReach === undefined
      ? undefined
      : universeAudienceReach === UniverseAudienceReachEnum.Private
        ? PublishStatusVariant.PrivateNoPlaytesters
        : audienceReachToPublicStatusVariant(universeAudienceReach);

  let baseView: ReactNode;
  if (
    statusSectionError !== undefined &&
    (destination === 'status' || destination === 'unpublished')
  ) {
    const audienceReachSlots = renderAudienceReachSection();
    baseView = (
      <div
        data-publishing-transition-content
        className='flex max-width-[800px] flex-col gap-xxlarge '>
        <span className='[display:contents]'>{audienceReachSlots.notices}</span>
        <Card variant='Emphasis' density='Comfortable'>
          <div className='flex flex-col gap-xxlarge'>
            {statusSummaryVariant === undefined ? (
              <PublishingStatusSectionError
                variant={statusSectionError}
                onRefresh={retryStatusSection}
              />
            ) : (
              <PublishStatusSummary
                experience={configuration.experience}
                iconUrl={status.iconUrl}
                experienceUrl={undefined}
                variant={statusSummaryVariant}
                isPrivate={universeAudienceReach === UniverseAudienceReachEnum.Private}
                onEditDetails={noop}
                onPlaytest={noopPlaytest}
                useCreatorHubStatusLayout
                hideActions
                onManageAccess={host.onManageAccess === undefined ? undefined : handleManageAccess}
                isUnrated={configuration.isUnrated}
                isRestricted={isRestricted}
              />
            )}
          </div>
        </Card>
        <span className='[display:contents]'>{audienceReachSlots.content}</span>
      </div>
    );
  } else if (destination === 'configuring') {
    baseView = (
      <QuestionnaireIntro
        choice={configuration.questionnaireChoice}
        isPublishing={configuration.isPublishing}
        isAgeVerified={configuration.isAgeVerified}
        actionsAlignment='Start'
        publishErrorKey={basePublishErrorKey}
        onSelect={actions.setQuestionnaireChoice}
        onBack={actions.backFromConfiguring}
        onContinue={actions.openQuestionnaire}
        onPublish={actions.publish}
      />
    );
  } else if (destination === 'unpublished') {
    baseView = <UnpublishedExperience onOpenStudio={actions.openStudio} />;
  } else if (
    destination === 'status' &&
    !status.isPrivate &&
    gameDetailsFulfillment === 'pending' &&
    settledGameDetailsUniverseId !== universeId &&
    !showGameDetailsForm
  ) {
    baseView = <PageLoading />;
  } else {
    const audienceReachSlots = renderAudienceReachSection();
    baseView = (
      <div
        data-publishing-transition-content
        className='flex max-width-[800px] flex-col gap-xxlarge '>
        <span className='[display:contents]'>{audienceReachSlots.notices}</span>
        {basePublishErrorKey !== undefined && (
          <PublishingErrorAlert translationKey={basePublishErrorKey} />
        )}
        <Card variant='Emphasis' density='Comfortable'>
          <PublishStatusSummary
            experience={configuration.experience}
            iconUrl={status.iconUrl}
            experienceUrl={status.experienceUrl}
            variant={status.variant}
            isPrivate={status.isPrivate}
            onEditDetails={actions.editGameDetails}
            onPlaytest={actions.onPlaytest}
            useCreatorHubStatusLayout
            hideExperienceIcon={showGameDetailsForm}
            hideGameLink={showGameDetailsForm}
            hideEditDetails={showGameDetailsForm}
            subtitle={
              gameDetailsSession?.missingFields ? (
                <AddMetadataSubtitle missingFields={gameDetailsSession.missingFields} />
              ) : undefined
            }
            onManageAccess={host.onManageAccess === undefined ? undefined : handleManageAccess}
            isUnrated={configuration.isUnrated}
            isRestricted={isRestricted}
          />
          {status.isPrivate && (
            <div className='padding-top-xxlarge'>
              <PublishStatusActionList
                isPrivate={status.isPrivate}
                hasPlaytesters={status.hasPlaytesters}
                isAllAges={status.isAllAges}
                isPublishing={configuration.isPublishing}
                size='Medium'
                canInvitePlaytesters={status.canInvitePlaytesters}
                isAgeEstimationVerified={status.isAgeEstimationVerified}
                isGroupOwned={status.isGroupOwned}
                isGroupTesterManagementEnabled={status.isGroupTesterManagementEnabled}
                hideHeading
                onInvitePlaytesters={invite === undefined ? noop : actions.inviteToPlaytest}
                onManagePlaytesters={invite === undefined ? noop : actions.managePlaytesters}
                onManageGroupPlaytesters={actions.manageGroupPlaytesters}
                onPublishPublicly={actions.beginPublishing}
                onPromoteWithAds={actions.promoteWithAds}
                onReachPlayersUnder16={actions.reachPlayersUnder16}
              />
            </div>
          )}
        </Card>
        {showGameDetailsForm ? (
          <GameDetailsForm
            {...gameDetails.formProps}
            variant='Dialog'
            missingFields={gameDetailsSession.missingFields}
            onDiscardStagedChanges={gameDetails.actions.reset}
            onFieldDirtyChange={setHasDirtyGameDetailsFields}
          />
        ) : (
          <span className='[display:contents]'>{audienceReachSlots.content}</span>
        )}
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
      <AgeVerificationDialog
        open={state.step === 'ageVerification'}
        onOpenChange={handleAgeVerificationOpenChange}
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
      />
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
