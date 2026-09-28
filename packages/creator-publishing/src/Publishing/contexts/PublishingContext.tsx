import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FunctionComponent,
  type PropsWithChildren,
} from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getUniverseAgeEstimationStatusQueryOptions } from '../../queries/coreContentQueries';
import {
  getActivateUniverseMutationOptions,
  getUpdateUniverseAudienceMutationOptions,
  refreshAudienceReach,
} from '../../queries/developQueries';
import { getSubmitSimplifiedRatingMutationOptions } from '../../queries/experienceGuidelinesQueries';
import type { TIntroChoice } from '../../Questionnaire/QuestionnaireIntro';
import { getSubmitAnswersMutationKey } from '../../Questionnaire/utils/queries';
import {
  PublishingAction,
  PublishingCollaboratorsTab,
  PublishingOperation,
  PublishingOperationStatus,
  PublishingPlatform,
  PublishingStep,
  type TPublishingPlatform,
  type TPublishingOperation,
  type TPublishingOperationStatus,
} from '../../telemetry/publishingEvents';
import { usePublishingTelemetry } from '../../telemetry/PublishingTelemetryContext';
import { getAgeVerificationUrl } from '../age-verification/getAgeVerificationUrl';
import {
  AgeVerificationPollingStopReason,
  type TAgeVerificationPollingStopReason,
} from '../age-verification/useAgeVerificationStatus';
import { getPublishErrorTranslationKey } from '../game-details/configureUniverseErrorUtils';
import {
  getCreatorHubPlaceIconUrl,
  getCreatorHubPlaceThumbnailsUrl,
} from '../game-details/getCreatorHubPlaceMediaUrl';
import useGameDetailsEditor, { type TGameDetailsEditor } from '../hooks/useGameDetailsEditor';
import type { TInviteProps } from '../invite/Invite';
import { getExperienceUrl } from '../status/getExperienceUrl';
import {
  PublishStatusVariant,
  type TPublishStatusProps,
  type TPublishStatusVariant,
} from '../status/PublishStatus';
import type { TPublishReleaseType } from '../utils/audienceUtils';
import { releaseTypeToAudiences } from '../utils/audienceUtils';
import { InviteAgeRequirementTranslationKey } from '../utils/inviteErrorUtils';
import { usePublishingData, type TPublishingExperience } from './PublishingDataContext';

export type { TPublishingExperience };

export type TPublishingStep = 'status' | 'configuring' | 'invite' | 'ageVerification';

export type TPublishingInitialStep = Extract<TPublishingStep, 'status' | 'configuring'>;

export type TPublishingViewTransition = 'none' | 'fadeIn';

export type TPublishingFlowState = {
  step: TPublishingStep;
  editor: 'closed' | 'gameDetails';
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
  addMoreCollaborators: VoidFunction;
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
  onPlaytest: (experienceUrl: string) => void;
  openStudio: VoidFunction;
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
    | 'canInvitePlaytesters'
    | 'isAgeEstimationVerified'
    | 'isGroupOwned'
  > & { isUnpublished: boolean };
  configuration: {
    experience: TPublishingExperience;
    iconUrl: string | undefined;
    publishStatusVariant: TPublishStatusVariant;
    releaseType: TPublishReleaseType | undefined;
    questionnaireChoice: TIntroChoice | undefined;
    isPublishing: boolean;
    isAgeVerified: boolean;
    isAgeVerificationBlocked: boolean;
    isInvitingEarlyTesters: boolean;
    isAgeVerificationPolling: boolean;
    publishErrorKey: string | undefined;
  };
  gameDetails: TGameDetailsEditor;
  invite: Pick<TInviteProps, 'universeId' | 'userId'> | undefined;
  host: {
    onManageCollaborators: VoidFunction | undefined;
    onTitleChanged: (title: string) => void;
    viewTransition: TPublishingViewTransition;
  };
};

const AgeVerificationOperationStatus = {
  [AgeVerificationPollingStopReason.Verified]: PublishingOperationStatus.Success,
  [AgeVerificationPollingStopReason.Timeout]: PublishingOperationStatus.Timeout,
  [AgeVerificationPollingStopReason.Error]: PublishingOperationStatus.Failure,
  [AgeVerificationPollingStopReason.Stopped]: PublishingOperationStatus.Failure,
} as const satisfies Record<TAgeVerificationPollingStopReason, TPublishingOperationStatus>;

const noop = () => {};

const PublishingContext = createContext<TPublishingFlow | undefined>(undefined);

export type TPublishingProviderProps = PropsWithChildren<{
  platform?: TPublishingPlatform;
  onClose?: VoidFunction;
  onManageCollaborators?: VoidFunction;
  onManagePlaytesters?: VoidFunction;
  onPromoteWithAds?: VoidFunction;
  onReachPlayersUnder16?: VoidFunction;
  onManageReach?: VoidFunction;
  onOpenQuestionnaire?: (canSkipAgeVerification: boolean) => void;
  onStartAgeVerification?: VoidFunction;
  onTitleChanged?: (title: string) => void;
  viewTransition?: TPublishingViewTransition;
  onPlaytest?: (experienceUrl: string) => void;
  onOpenStudio?: (universeId: number, rootPlaceId: number) => void;
  initialStep?: TPublishingInitialStep;
  onInitialStepApplied?: VoidFunction;
}>;

export const PublishingProvider: FunctionComponent<TPublishingProviderProps> = ({
  platform = PublishingPlatform.Studio,
  onClose = noop,
  onManageCollaborators,
  onManagePlaytesters = noop,
  onPromoteWithAds = noop,
  onReachPlayersUnder16 = noop,
  onManageReach = noop,
  onOpenQuestionnaire = noop,
  onStartAgeVerification = noop,
  onTitleChanged = noop,
  viewTransition = 'none',
  onPlaytest = noop,
  onOpenStudio = noop,
  initialStep = 'status',
  onInitialStepApplied,
  children,
}) => {
  const {
    universeId,
    experience,
    experienceOwnerId,
    currentReleaseType,
    isUnpublished,
    iconUrl,
    thumbnailUrl,
    thumbnailIds,
    publishStatusVariant,
    ageVerification,
    isAgeVerificationBlocked = false,
    skipAgeVerification = false,
    hasContentRating,
    isGroupOwned = false,
  } = usePublishingData();
  const queryClient = useQueryClient();
  const telemetry = usePublishingTelemetry();
  const canSkipAgeVerification =
    skipAgeVerification ||
    (ageVerification.status !== undefined && ageVerification.status !== false);
  const [ageVerificationOrigin, setAgeVerificationOrigin] = useState<'invite' | 'publish'>(
    'publish',
  );
  const [hasCompletedQuestionnaire] = useState(() => {
    const mutationCache = queryClient.getMutationCache();
    const completedSubmissions = mutationCache.findAll({
      exact: true,
      mutationKey: getSubmitAnswersMutationKey(universeId),
      status: 'success',
    });
    completedSubmissions.forEach((submission) => mutationCache.remove(submission));
    return completedSubmissions.length > 0;
  });
  // A return request must not reopen the simplified intro for a rated experience. Unknown
  // ratings (a failed lookup) fall back to status; the data provider waits for pending lookups.
  const [resolvedInitialStep] = useState<TPublishingInitialStep>(() =>
    initialStep === 'configuring' && (hasContentRating !== false || hasCompletedQuestionnaire)
      ? 'status'
      : initialStep,
  );
  const [state, setState] = useState<TPublishingFlowState>({
    step: resolvedInitialStep,
    editor: 'closed',
  });
  const [releaseType, setReleaseType] = useState<TPublishReleaseType | undefined>(
    // Configuring is the only step that you can jump to at the moment, and is behind the 'publish to
    // public' flow
    resolvedInitialStep === 'configuring' ? 'Public' : currentReleaseType,
  );
  const [questionnaireChoice, setQuestionnaireChoice] = useState<TIntroChoice | undefined>();
  const [publishErrorKey, setPublishErrorKey] = useState<string | undefined>();
  const inviteOperationStartedAt = useRef<number | null>(null);
  const gameDetailsOperationStartedAt = useRef<number | null>(null);
  const publishOperationStartedAt = useRef<number | null>(null);
  const hasCompletedFlow = useRef(false);

  const { mutateAsync: updateAudience, isPending: isUpdateAudiencePending } = useMutation(
    getUpdateUniverseAudienceMutationOptions(universeId, experience.rootPlaceId),
  );
  const { mutateAsync: activateUniverse, isPending: isActivateUniversePending } = useMutation({
    ...getActivateUniverseMutationOptions(universeId),
    onSuccess: () => refreshAudienceReach(queryClient, universeId, experience.rootPlaceId),
  });
  const { mutateAsync: submitSimplifiedRating, isPending: isSubmitSimplifiedRatingPending } =
    useMutation(getSubmitSimplifiedRatingMutationOptions(universeId));

  const hasInitialized = useRef(false);
  useEffect(() => {
    if (hasInitialized.current) {
      return;
    }
    hasInitialized.current = true;
    telemetry.logFlowStarted();
    telemetry.logStepViewed({
      step:
        resolvedInitialStep === 'configuring'
          ? PublishingStep.ContentRating
          : PublishingStep.Initial,
    });
    onInitialStepApplied?.();
  }, [onInitialStepApplied, resolvedInitialStep, telemetry]);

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

  const completePublishOperation = useCallback(
    (status: TPublishingOperationStatus) => {
      const startedAt = publishOperationStartedAt.current ?? Date.now();
      completeOperation(PublishingOperation.Publish, startedAt, status);
      publishOperationStartedAt.current = null;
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
    genreLockExpirationTime: experience.genreLockExpirationTime,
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

  const handleBackFromConfiguring = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Back);
    telemetry.logStepViewed({ step: PublishingStep.Initial });
    setPublishErrorKey(undefined);
    setState({ step: 'status', editor: 'closed' });
  }, [telemetry]);

  const finishFlow = useCallback(() => {
    hasCompletedFlow.current = true;
    telemetry.logFlowCompleted();
    telemetry.logStepViewed({ step: PublishingStep.Initial });
    setState({ step: 'status', editor: 'closed' });
  }, [telemetry]);

  const finishOrVerifyAge = useCallback(() => {
    if (canSkipAgeVerification) {
      finishFlow();
      return;
    }
    setAgeVerificationOrigin('publish');
    telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
    setState({ step: 'ageVerification', editor: 'closed' });
  }, [canSkipAgeVerification, finishFlow, telemetry]);

  const publishPublicly = useCallback(
    async (submitRating: boolean) => {
      setPublishErrorKey(undefined);
      publishOperationStartedAt.current = Date.now();
      startOperation(PublishingOperation.Publish);
      try {
        if (submitRating) {
          await submitSimplifiedRating();
        }
      } catch (error) {
        completePublishOperation(PublishingOperationStatus.Failure);
        setPublishErrorKey(getPublishErrorTranslationKey(error));
        return;
      }

      if (!canSkipAgeVerification) {
        finishOrVerifyAge();
        return;
      }

      try {
        await updateAudience(releaseTypeToAudiences('Public'));
        await activateUniverse();
        completePublishOperation(PublishingOperationStatus.Success);
        finishFlow();
      } catch (error) {
        completePublishOperation(PublishingOperationStatus.Failure);
        setPublishErrorKey(getPublishErrorTranslationKey(error));
      }
    },
    [
      activateUniverse,
      canSkipAgeVerification,
      completePublishOperation,
      finishFlow,
      finishOrVerifyAge,
      startOperation,
      submitSimplifiedRating,
      updateAudience,
    ],
  );

  const handlePublish = useCallback(async () => {
    if (!releaseType) {
      return;
    }
    setPublishErrorKey(undefined);
    await publishPublicly(true);
  }, [publishPublicly, releaseType]);

  const isPublishing =
    isSubmitSimplifiedRatingPending || isUpdateAudiencePending || isActivateUniversePending;
  // Already-rated Continue calls publishPublicly immediately, and canSkipAgeVerification is false
  // while the age-verification query is still loading. Wait for status the same way the
  // questionnaire-resume effect does so verified creators are not sent to FAE.
  const isWaitingForAgeVerification =
    hasContentRating === true && ageVerification.status === undefined;

  const handleBeginPublishing = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.ReleaseOnRoblox);
    setPublishErrorKey(undefined);
    setReleaseType('Public');
    setQuestionnaireChoice(undefined);
    if (hasContentRating) {
      if (isPublishing || ageVerification.status === undefined) {
        return;
      }
      void publishPublicly(false);
      return;
    }
    telemetry.logStepViewed({ step: PublishingStep.ContentRating });
    setState({ step: 'configuring', editor: 'closed' });
  }, [ageVerification.status, hasContentRating, isPublishing, publishPublicly, telemetry]);

  // The questionnaire is a separate host surface, so the flow remounts on the way back from a
  // completed one. Returning creators take the same make-public-or-FAE path the
  // no-restricted-content answer takes, minus the simplified rating the questionnaire replaces.
  const hasResumedFromQuestionnaire = useRef(false);
  useEffect(() => {
    if (
      initialStep !== 'status' ||
      !hasCompletedQuestionnaire ||
      ageVerification.status === undefined ||
      hasResumedFromQuestionnaire.current
    ) {
      return;
    }
    hasResumedFromQuestionnaire.current = true;
    queueMicrotask(() => {
      // Skipped age verification already published before returning here.
      if (currentReleaseType === 'Public') {
        finishFlow();
        return;
      }
      void publishPublicly(false);
    });
  }, [
    ageVerification.status,
    currentReleaseType,
    finishFlow,
    hasCompletedQuestionnaire,
    initialStep,
    publishPublicly,
  ]);

  const handleBackFromAgeVerification = useCallback(() => {
    ageVerification.stopPolling();
    if (publishOperationStartedAt.current !== null) {
      completePublishOperation(PublishingOperationStatus.Failure);
    }
    telemetry.logActionClicked(PublishingAction.Back);
    setPublishErrorKey(undefined);
    if (ageVerificationOrigin === 'invite' || hasContentRating) {
      telemetry.logStepViewed({ step: PublishingStep.Initial });
      setState({ step: 'status', editor: 'closed' });
      return;
    }
    telemetry.logStepViewed({ step: PublishingStep.ContentRating });
    setState({ step: 'configuring', editor: 'closed' });
  }, [
    ageVerification,
    ageVerificationOrigin,
    completePublishOperation,
    hasContentRating,
    telemetry,
  ]);

  const handleContinueAgeVerification = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Continue);
    // Stop any in-flight poll so a Continue retry attaches fresh callbacks instead of no-op'ing.
    ageVerification.stopPolling();
    setPublishErrorKey(undefined);
    // Studio's WebView cannot host the camera flow, so verification always opens in the browser.
    window.open(getAgeVerificationUrl(), '_blank', 'noopener,noreferrer');
    onStartAgeVerification();

    // Start polling for FAE status
    const startedAt = Date.now();
    startOperation(PublishingOperation.FacialAgeEstimation);
    ageVerification.startPolling({
      onStopped: (reason) => {
        completeOperation(
          PublishingOperation.FacialAgeEstimation,
          startedAt,
          AgeVerificationOperationStatus[reason],
        );
        if (reason !== AgeVerificationPollingStopReason.Verified) {
          return;
        }

        void (async () => {
          const ageStatus = await queryClient.fetchQuery({
            ...getUniverseAgeEstimationStatusQueryOptions(universeId),
            staleTime: 0,
          });

          if (ageVerificationOrigin === 'invite') {
            if (ageStatus.canInvitePlaytesters) {
              telemetry.logStepViewed({
                step: PublishingStep.Collaborators,
                tab: PublishingCollaboratorsTab.Playtesters,
              });
              setState({ step: 'invite', editor: 'closed' });
              return;
            }
            telemetry.logStepViewed({ step: PublishingStep.Initial });
            setPublishErrorKey(InviteAgeRequirementTranslationKey);
            setState({ step: 'status', editor: 'closed' });
            return;
          }

          try {
            await updateAudience(releaseTypeToAudiences('Public'));
            await activateUniverse();
            completePublishOperation(PublishingOperationStatus.Success);
            finishFlow();
          } catch (error) {
            completePublishOperation(PublishingOperationStatus.Failure);
            setPublishErrorKey(getPublishErrorTranslationKey(error));
          }
        })();
      },
    });
  }, [
    activateUniverse,
    ageVerification,
    ageVerificationOrigin,
    completeOperation,
    completePublishOperation,
    finishFlow,
    onStartAgeVerification,
    queryClient,
    startOperation,
    telemetry,
    universeId,
    updateAudience,
  ]);

  const handleEditGameDetails = useCallback(() => {
    gameDetails.actions.reset();
    telemetry.logStepViewed({ step: PublishingStep.GameDetails });
    setState((currentState) => ({ ...currentState, editor: 'gameDetails' }));
  }, [gameDetails.actions, telemetry]);

  const handleInviteToPlaytest = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.InvitePlaytesters);
    setPublishErrorKey(undefined);
    if (ageVerification.status === false) {
      setAgeVerificationOrigin('invite');
      telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
      setState({ step: 'ageVerification', editor: 'closed' });
      return;
    }
    telemetry.logStepViewed({
      step: PublishingStep.Collaborators,
      tab: PublishingCollaboratorsTab.Playtesters,
    });
    setState({ step: 'invite', editor: 'closed' });
  }, [ageVerification.status, telemetry]);

  const handleAddMoreCollaborators = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.AddMoreCollaborators);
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
    telemetry.logActionClicked(PublishingAction.ManagePlaytesters);
    setPublishErrorKey(undefined);
    telemetry.logStepViewed({
      step: PublishingStep.Collaborators,
      tab: PublishingCollaboratorsTab.Playtesters,
    });
    if (platform === PublishingPlatform.Studio) {
      setState({ step: 'invite', editor: 'closed' });
      return;
    }
    onManagePlaytesters();
  }, [onManagePlaytesters, platform, telemetry]);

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
  // The questionnaire ends in its own publish CTA, so it needs the same age-verification gate the
  // no-restricted-content answer applies here.
  const handleOpenQuestionnaire = useCallback(
    () => handleManageOnCreatorHub(() => onOpenQuestionnaire(canSkipAgeVerification)),
    [canSkipAgeVerification, handleManageOnCreatorHub, onOpenQuestionnaire],
  );

  const handleClose = useCallback(() => {
    if (!hasCompletedFlow.current) {
      telemetry.logFlowExited();
    }
    setPublishErrorKey(undefined);
    onClose();
  }, [onClose, telemetry]);

  const handleOpenStudio = useCallback(() => {
    onOpenStudio(universeId, experience.rootPlaceId);
  }, [experience.rootPlaceId, onOpenStudio, universeId]);

  const experienceUrl = experience.rootPlaceId
    ? getExperienceUrl(experience.rootPlaceId)
    : undefined;
  const isPrivate =
    publishStatusVariant === PublishStatusVariant.PrivateNoPlaytesters ||
    publishStatusVariant === PublishStatusVariant.PrivatePlaytesters;
  const hasPlaytesters = publishStatusVariant === PublishStatusVariant.PrivatePlaytesters;
  const isAllAges =
    publishStatusVariant === PublishStatusVariant.PublicAllAges ||
    publishStatusVariant === PublishStatusVariant.PublicAges5Plus;

  const handleSetQuestionnaireChoice = useCallback((choice: TIntroChoice) => {
    setPublishErrorKey(undefined);
    setQuestionnaireChoice(choice);
  }, []);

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
      addMoreCollaborators: handleAddMoreCollaborators,
      cancelInviteToPlaytest: handleCancelInviteToPlaytest,
      inviteOperationStarted: handleInviteOperationStarted,
      inviteOperationCompleted: handleInviteOperationCompleted,
      close: handleClose,
      managePlaytesters: handleManagePlaytesters,
      promoteWithAds: handlePromoteWithAds,
      reachPlayersUnder16: handleReachPlayersUnder16,
      manageReach: handleManageReach,
      openQuestionnaire: handleOpenQuestionnaire,
      onPlaytest,
      openStudio: handleOpenStudio,
      setQuestionnaireChoice: handleSetQuestionnaireChoice,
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
      handleAddMoreCollaborators,
      handleManagePlaytesters,
      handleManageReach,
      handleOpenQuestionnaire,
      handleOpenStudio,
      handlePromoteWithAds,
      handlePublish,
      handleReachPlayersUnder16,
      handleSetQuestionnaireChoice,
      onPlaytest,
    ],
  );

  const publishing = useMemo<TPublishingFlow>(
    () => ({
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
        isUnpublished,
        canInvitePlaytesters: ageVerification.canInvitePlaytesters,
        isAgeEstimationVerified: ageVerification.status === true,
        isGroupOwned,
      },
      configuration: {
        experience,
        iconUrl,
        publishStatusVariant,
        releaseType,
        questionnaireChoice,
        isPublishing: isPublishing || isWaitingForAgeVerification,
        isAgeVerified: canSkipAgeVerification,
        isAgeVerificationBlocked,
        isInvitingEarlyTesters: ageVerificationOrigin === 'invite',
        isAgeVerificationPolling: ageVerification.isPolling,
        publishErrorKey,
      },
      gameDetails,
      invite:
        experienceOwnerId === undefined ? undefined : { universeId, userId: experienceOwnerId },
      host: { onManageCollaborators, onTitleChanged, viewTransition },
      platform,
    }),
    [
      actions,
      ageVerificationOrigin,
      ageVerification.canInvitePlaytesters,
      ageVerification.isPolling,
      ageVerification.status,
      canSkipAgeVerification,
      experience,
      experienceOwnerId,
      experienceUrl,
      gameDetails,
      hasPlaytesters,
      iconUrl,
      isAgeVerificationBlocked,
      isAllAges,
      isGroupOwned,
      isPrivate,
      isPublishing,
      isUnpublished,
      isWaitingForAgeVerification,
      onManageCollaborators,
      onTitleChanged,
      platform,
      publishErrorKey,
      publishStatusVariant,
      questionnaireChoice,
      releaseType,
      state,
      universeId,
      viewTransition,
    ],
  );

  return <PublishingContext.Provider value={publishing}>{children}</PublishingContext.Provider>;
};

export const usePublishing = (): TPublishingFlow => {
  const publishing = useContext(PublishingContext);
  if (publishing === undefined) {
    throw new Error('usePublishing must be used within PublishingProvider.');
  }
  return publishing;
};
