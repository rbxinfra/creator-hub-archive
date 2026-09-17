import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getUniverseAudienceReachQueryKey } from '../../queries/coreContentQueries';
import {
  getUniverseConfigurationQueryOptions,
  getUpdateUniverseAudienceMutationOptions,
} from '../../queries/developQueries';
import { getSubmitSimplifiedRatingMutationOptions } from '../../queries/experienceGuidelinesQueries';
import type { TIntroChoice } from '../../Questionnaire/QuestionnaireIntro';
import {
  PublishingAction,
  PublishingCollaboratorsTab,
  PublishingOperation,
  PublishingOperationStatus,
  PublishingStep,
  type TPublishingPlatform,
  type TPublishingOperation,
  type TPublishingOperationStatus,
} from '../../telemetry/publishingEvents';
import { usePublishingTelemetry } from '../../telemetry/PublishingTelemetryContext';
import { getAgeVerificationUrl } from '../age-verification/getAgeVerificationUrl';
import type { TExperienceGenre, TExperienceSubgenre } from '../game-details/experienceGenres';
import {
  getCreatorHubPlaceIconUrl,
  getCreatorHubPlaceThumbnailsUrl,
} from '../game-details/getCreatorHubPlaceMediaUrl';
import type { TInviteProps } from '../invite/Invite';
import { getExperienceUrl } from '../status/getExperienceUrl';
import {
  PublishStatusVariant,
  type TPublishStatusProps,
  type TPublishStatusVariant,
} from '../status/PublishStatus';
import type { TPublishReleaseType } from '../utils/audienceUtils';
import { releaseTypeToAudiences } from '../utils/audienceUtils';
import useGameDetailsEditor, { type TGameDetailsEditor } from './useGameDetailsEditor';

export type TPublishingExperience = {
  rootPlaceId: number;
  name?: string;
  description?: string;
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
  isGenreLocked?: boolean;
  creator?: {
    name?: string;
    hasVerifiedBadge?: boolean;
  };
};

export type TPublishingStep = 'status' | 'configuring' | 'invite' | 'ageVerification';

export type TPublishingFlowState = {
  step: TPublishingStep;
  editor: 'closed' | 'gameDetails';
};

export type TPublishingFlowOptions = {
  universeId: number;
  platform: TPublishingPlatform;
  experience: TPublishingExperience;
  experienceOwnerId: number | undefined;
  currentReleaseType: TPublishReleaseType | undefined;
  iconUrl: string | undefined;
  thumbnailUrl: string | undefined;
  thumbnailIds: number[];
  publishStatusVariant: TPublishStatusVariant;
  isAgeVerified: boolean;
  onClose: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
  onManageReach: VoidFunction;
  onOpenQuestionnaire: VoidFunction;
  onStartAgeVerification: VoidFunction;
  onTitleChanged: (title: string) => void;
};

export type TPublishingFlowActions = {
  beginPublishing: VoidFunction;
  backFromConfiguring: VoidFunction;
  publish: () => Promise<void>;
  backFromAgeVerification: VoidFunction;
  continueAgeVerification: VoidFunction;
  editGameDetails: VoidFunction;
  closeGameDetails: VoidFunction;
  inviteToPlaytest: VoidFunction;
  cancelInviteToPlaytest: VoidFunction;
  inviteOperationStarted: VoidFunction;
  inviteOperationCompleted: (status: TPublishingOperationStatus) => void;
  close: VoidFunction;
  managePlaytesters: VoidFunction;
  promoteWithAds: VoidFunction;
  reachPlayersUnder16: VoidFunction;
  manageReach: VoidFunction;
  openQuestionnaire: VoidFunction;
  setQuestionnaireChoice: (choice: TIntroChoice) => void;
  setReleaseType: (releaseType: TPublishReleaseType) => void;
};

export type TPublishingFlow = {
  state: TPublishingFlowState;
  actions: TPublishingFlowActions;
  platform: TPublishingPlatform;
  status: Pick<
    TPublishStatusProps,
    | 'experience'
    | 'iconUrl'
    | 'experienceUrl'
    | 'variant'
    | 'isPrivate'
    | 'hasPlaytesters'
    | 'isAllAges'
  >;
  configuration: {
    experience: TPublishingExperience;
    iconUrl: string | undefined;
    publishStatusVariant: TPublishStatusVariant;
    releaseType: TPublishReleaseType | undefined;
    questionnaireChoice: TIntroChoice | undefined;
    isPublishing: boolean;
  };
  gameDetails: TGameDetailsEditor;
  invite: Pick<TInviteProps, 'universeId' | 'userId'> | undefined;
  host: {
    onTitleChanged: (title: string) => void;
  };
};

const usePublishingFlow = ({
  universeId,
  platform,
  experience,
  experienceOwnerId,
  currentReleaseType,
  iconUrl,
  thumbnailUrl,
  thumbnailIds,
  publishStatusVariant,
  isAgeVerified,
  onClose,
  onManagePlaytesters,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  onOpenQuestionnaire,
  onStartAgeVerification,
  onTitleChanged,
}: TPublishingFlowOptions): TPublishingFlow => {
  const queryClient = useQueryClient();
  const telemetry = usePublishingTelemetry();
  const [state, setState] = useState<TPublishingFlowState>({
    step: 'status',
    editor: 'closed',
  });
  const [releaseType, setReleaseType] = useState<TPublishReleaseType | undefined>(
    currentReleaseType,
  );
  const [questionnaireChoice, setQuestionnaireChoice] = useState<TIntroChoice | undefined>();
  const inviteOperationStartedAt = useRef<number | null>(null);
  const gameDetailsOperationStartedAt = useRef<number | null>(null);
  const hasCompletedFlow = useRef(false);

  const { mutateAsync: updateAudience, isPending: isUpdateAudiencePending } = useMutation({
    ...getUpdateUniverseAudienceMutationOptions(universeId, experience.rootPlaceId),
    onSuccess: (universeConfiguration, audiences) => {
      queryClient.setQueryData(
        getUniverseConfigurationQueryOptions(universeId, experience.rootPlaceId).queryKey,
        { ...universeConfiguration, audiences },
      );
      return queryClient.invalidateQueries({
        queryKey: getUniverseAudienceReachQueryKey(universeId),
      });
    },
  });
  const { mutateAsync: submitSimplifiedRating, isPending: isSubmitSimplifiedRatingPending } =
    useMutation(getSubmitSimplifiedRatingMutationOptions(universeId));

  useEffect(() => {
    telemetry.logFlowStarted();
    telemetry.logStepViewed({ step: PublishingStep.Initial });
  }, [telemetry]);

  const completeOperation = useCallback(
    (operation: TPublishingOperation, startedAt: number, status: TPublishingOperationStatus) => {
      telemetry.logOperationCompleted(operation, Date.now() - startedAt, status);
    },
    [telemetry],
  );

  const startOperation = useCallback(
    (operation: TPublishingOperation) => telemetry.logOperationStarted(operation),
    [telemetry],
  );

  const logBaseStepViewed = useCallback(() => {
    telemetry.logStepViewed({
      step: state.step === 'configuring' ? PublishingStep.ContentRating : PublishingStep.Initial,
    });
  }, [state.step, telemetry]);

  const handleGameDetailsClosed = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Back);
    logBaseStepViewed();
    setState((currentState) => ({ ...currentState, editor: 'closed' }));
  }, [logBaseStepViewed, telemetry]);

  const handleGameDetailsSaveSucceeded = useCallback(() => {
    logBaseStepViewed();
    setState((currentState) => ({ ...currentState, editor: 'closed' }));
  }, [logBaseStepViewed]);

  const handleGameDetailsSaveStarted = useCallback(() => {
    gameDetailsOperationStartedAt.current = Date.now();
    startOperation(PublishingOperation.UpdateGameDetails);
  }, [startOperation]);

  const handleGameDetailsSaveCompleted = useCallback(
    (status: TPublishingOperationStatus) => {
      const startedAt = gameDetailsOperationStartedAt.current ?? Date.now();
      completeOperation(PublishingOperation.UpdateGameDetails, startedAt, status);
      gameDetailsOperationStartedAt.current = null;
    },
    [completeOperation],
  );

  const iconCreatorHubUrl = getCreatorHubPlaceIconUrl(universeId, experience.rootPlaceId);
  const thumbnailCreatorHubUrl = getCreatorHubPlaceThumbnailsUrl(
    universeId,
    experience.rootPlaceId,
  );
  const gameDetails = useGameDetailsEditor({
    universeId,
    rootPlaceId: experience.rootPlaceId,
    name: experience.name ?? '',
    description: experience.description ?? '',
    genre: experience.genre,
    subgenre: experience.subgenre,
    isGenreLocked: experience.isGenreLocked,
    iconUrl,
    thumbnailUrl,
    thumbnailIds,
    iconCreatorHubUrl,
    thumbnailCreatorHubUrl,
    onClose: handleGameDetailsClosed,
    onSaveStarted: handleGameDetailsSaveStarted,
    onSaveCompleted: handleGameDetailsSaveCompleted,
    onSaveSucceeded: handleGameDetailsSaveSucceeded,
  });

  const handleBeginPublishing = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.ReleaseOnRoblox);
    telemetry.logStepViewed({ step: PublishingStep.ContentRating });
    setReleaseType('Public');
    setQuestionnaireChoice(undefined);
    setState({ step: 'configuring', editor: 'closed' });
  }, [telemetry]);

  const handleBackFromConfiguring = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Back);
    telemetry.logStepViewed({ step: PublishingStep.Initial });
    setState({ step: 'status', editor: 'closed' });
  }, [telemetry]);

  const handlePublish = useCallback(async () => {
    if (!releaseType) {
      return;
    }
    if (!isAgeVerified) {
      telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
      setState({ step: 'ageVerification', editor: 'closed' });
      return;
    }
    const startedAt = Date.now();
    startOperation(PublishingOperation.Publish);
    try {
      await submitSimplifiedRating();
      if (releaseType !== currentReleaseType) {
        await updateAudience(releaseTypeToAudiences(releaseType));
      }
      completeOperation(PublishingOperation.Publish, startedAt, PublishingOperationStatus.Success);
      hasCompletedFlow.current = true;
      telemetry.logFlowCompleted();
      telemetry.logStepViewed({ step: PublishingStep.Initial });
      setState({ step: 'status', editor: 'closed' });
    } catch {
      completeOperation(PublishingOperation.Publish, startedAt, PublishingOperationStatus.Failure);
    }
  }, [
    completeOperation,
    currentReleaseType,
    isAgeVerified,
    releaseType,
    startOperation,
    submitSimplifiedRating,
    telemetry,
    updateAudience,
  ]);

  const handleBackFromAgeVerification = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Back);
    telemetry.logStepViewed({ step: PublishingStep.ContentRating });
    setState({ step: 'configuring', editor: 'closed' });
  }, [telemetry]);

  const handleContinueAgeVerification = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Continue);
    // Studio's WebView cannot host the camera flow, so verification always opens in the browser.
    window.open(getAgeVerificationUrl(), '_blank', 'noopener,noreferrer');
    onStartAgeVerification();
  }, [onStartAgeVerification, telemetry]);

  const handleEditGameDetails = useCallback(() => {
    gameDetails.actions.reset();
    telemetry.logStepViewed({ step: PublishingStep.GameDetails });
    setState((currentState) => ({ ...currentState, editor: 'gameDetails' }));
  }, [gameDetails.actions, telemetry]);

  const handleInviteToPlaytest = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.InvitePlaytesters);
    telemetry.logStepViewed({
      step: PublishingStep.Collaborators,
      tab: PublishingCollaboratorsTab.Playtesters,
    });
    setState({ step: 'invite', editor: 'closed' });
  }, [telemetry]);

  const handleCancelInviteToPlaytest = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Back);
    telemetry.logStepViewed({ step: PublishingStep.Initial });
    setState({ step: 'status', editor: 'closed' });
  }, [telemetry]);

  const handleInviteOperationStarted = useCallback(() => {
    inviteOperationStartedAt.current = Date.now();
    startOperation(PublishingOperation.InvitePlaytesters);
  }, [startOperation]);

  const handleInviteOperationCompleted = useCallback(
    (status: TPublishingOperationStatus) => {
      const startedAt = inviteOperationStartedAt.current ?? Date.now();
      completeOperation(PublishingOperation.InvitePlaytesters, startedAt, status);
      inviteOperationStartedAt.current = null;
      if (status === PublishingOperationStatus.Success) {
        telemetry.logStepViewed({ step: PublishingStep.Initial });
        setState({ step: 'status', editor: 'closed' });
      }
    },
    [completeOperation, telemetry],
  );

  const handlePromoteWithAds = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.PromoteAds);
    onPromoteWithAds();
  }, [onPromoteWithAds, telemetry]);

  const handleManagePlaytesters = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.InvitePlaytesters);
    telemetry.logStepViewed({
      step: PublishingStep.Collaborators,
      tab: PublishingCollaboratorsTab.Playtesters,
    });
    onManagePlaytesters();
  }, [onManagePlaytesters, telemetry]);

  const handleManageOnCreatorHub = useCallback(
    (callback: VoidFunction) => {
      telemetry.logActionClicked(PublishingAction.ManageOnCreatorHub);
      callback();
    },
    [telemetry],
  );
  const handleReachPlayersUnder16 = useCallback(
    () => handleManageOnCreatorHub(onReachPlayersUnder16),
    [handleManageOnCreatorHub, onReachPlayersUnder16],
  );
  const handleManageReach = useCallback(
    () => handleManageOnCreatorHub(onManageReach),
    [handleManageOnCreatorHub, onManageReach],
  );
  const handleOpenQuestionnaire = useCallback(
    () => handleManageOnCreatorHub(onOpenQuestionnaire),
    [handleManageOnCreatorHub, onOpenQuestionnaire],
  );

  const handleClose = useCallback(() => {
    if (!hasCompletedFlow.current) {
      telemetry.logFlowExited();
    }
    onClose();
  }, [onClose, telemetry]);

  const experienceUrl = experience.rootPlaceId
    ? getExperienceUrl(experience.rootPlaceId)
    : undefined;
  const isPrivate =
    publishStatusVariant === PublishStatusVariant.PrivateNoPlaytesters ||
    publishStatusVariant === PublishStatusVariant.PrivatePlaytesters;
  const hasPlaytesters = publishStatusVariant === PublishStatusVariant.PrivatePlaytesters;
  const isAllAges = publishStatusVariant === PublishStatusVariant.PublicAllAges;

  const actions = useMemo<TPublishingFlowActions>(
    () => ({
      beginPublishing: handleBeginPublishing,
      backFromConfiguring: handleBackFromConfiguring,
      publish: handlePublish,
      backFromAgeVerification: handleBackFromAgeVerification,
      continueAgeVerification: handleContinueAgeVerification,
      editGameDetails: handleEditGameDetails,
      closeGameDetails: gameDetails.actions.close,
      inviteToPlaytest: handleInviteToPlaytest,
      cancelInviteToPlaytest: handleCancelInviteToPlaytest,
      inviteOperationStarted: handleInviteOperationStarted,
      inviteOperationCompleted: handleInviteOperationCompleted,
      close: handleClose,
      managePlaytesters: handleManagePlaytesters,
      promoteWithAds: handlePromoteWithAds,
      reachPlayersUnder16: handleReachPlayersUnder16,
      manageReach: handleManageReach,
      openQuestionnaire: handleOpenQuestionnaire,
      setQuestionnaireChoice,
      setReleaseType,
    }),
    [
      gameDetails.actions.close,
      handleBeginPublishing,
      handleBackFromAgeVerification,
      handleBackFromConfiguring,
      handleCancelInviteToPlaytest,
      handleClose,
      handleContinueAgeVerification,
      handleEditGameDetails,
      handleInviteOperationCompleted,
      handleInviteOperationStarted,
      handleInviteToPlaytest,
      handleManagePlaytesters,
      handleManageReach,
      handleOpenQuestionnaire,
      handlePromoteWithAds,
      handlePublish,
      handleReachPlayersUnder16,
    ],
  );

  return {
    state,
    actions,
    status: {
      experience,
      iconUrl,
      experienceUrl,
      variant: publishStatusVariant,
      isPrivate,
      hasPlaytesters,
      isAllAges,
    },
    configuration: {
      experience,
      iconUrl,
      publishStatusVariant,
      releaseType,
      questionnaireChoice,
      isPublishing: isSubmitSimplifiedRatingPending || isUpdateAudiencePending,
    },
    gameDetails,
    invite: experienceOwnerId === undefined ? undefined : { universeId, userId: experienceOwnerId },
    host: { onTitleChanged },
    platform,
  } satisfies TPublishingFlow;
};

export default usePublishingFlow;
