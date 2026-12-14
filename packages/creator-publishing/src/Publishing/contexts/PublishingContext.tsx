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
  type ReactNode,
} from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslationWithNamespace } from '@rbx/intl';
import {
  getUniverseAgeEstimationStatusQueryOptions,
  markAudienceReachRated,
  pollAudienceReachUntilRated,
  refreshVerificationStatus,
} from '../../queries/coreContentQueries';
import type { TUniverseAudienceReach } from '../../queries/coreContentQueries';
import {
  getActivateUniverseMutationOptions,
  getUpdateUniverseAudienceMutationOptions,
  refreshAudienceReach,
} from '../../queries/developQueries';
import {
  getAgeRecommendationsQueryKey,
  getAgeRecommendationsQueryOptions,
  getSubmitSimplifiedRatingMutationOptions,
  hasContentRatingFromAgeRecommendations,
} from '../../queries/experienceGuidelinesQueries';
import {
  isRatingPropagationError,
  RatingPropagationWindowMs,
  retryActivationWhileRatingPropagates,
} from '../../queries/utils/publishingRetry';
import type { TPublishingQuestionnaireProps } from '../../Questionnaire/containers/PublishingQuestionnaire';
import type { TIntroChoice } from '../../Questionnaire/QuestionnaireIntro';
import {
  PublishingAction,
  PublishingCollaboratorsTab,
  PublishingOperation,
  PublishingOperationStatus,
  PublishingPlatform,
  PublishingStep,
  type TInviteOperationCounts,
  type TPublishingOperation,
  type TPublishingOperationStatus,
  type TPublishingPlatform,
} from '../../telemetry/publishingEvents';
import { usePublishingTelemetry } from '../../telemetry/PublishingTelemetryContext';
import {
  getHttpStatusFallbackTranslationKey,
  HttpStatusFallbackTranslationKey,
} from '../../utils/getHttpStatusFallbackTranslationKey';
import {
  getAgeVerificationUrl,
  getIdVerificationUrl,
  type TAgeVerificationMethod,
} from '../age-verification/getAgeVerificationUrl';
import { getHostedVerificationQrUrl } from '../age-verification/getVerificationQrUrl';
import { startPersonaVerificationSession } from '../age-verification/startPersonaVerificationSession';
import {
  AgeVerificationPollingStopReason,
  type TAgeVerificationPollingStopReason,
} from '../age-verification/useAgeVerificationStatus';
import { getPublishErrorTranslationKey } from '../game-details/configureUniverseErrorUtils';
import {
  getCreatorHubPlaceIconUrl,
  getCreatorHubPlaceThumbnailsUrl,
} from '../game-details/getCreatorHubPlaceMediaUrl';
import type { TGameDetailsFulfillment } from '../game-details/useGameDetailsComplete';
import useGameDetailsEditor, { type TGameDetailsEditor } from '../hooks/useGameDetailsEditor';
import type { TInviteProps, TInviteShareSummary } from '../invite/Invite';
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

export type TPublishingStep =
  | 'status'
  | 'configuring'
  | 'questionnaire'
  | 'invite'
  | 'ageVerification';

export type TPublishingQuestionnaireRenderer = (props: TPublishingQuestionnaireProps) => ReactNode;

export type TPublishingAudienceReach = TUniverseAudienceReach;

export type TPublishingAudienceReachProps = {
  universeId: number;
  isPrivate: boolean;
  groupId: number | undefined;
  isGroupMemberNotOwner: boolean;
  /** `null` when the lookup failed. */
  audienceReach: TPublishingAudienceReach | null;
  /** Opens the questionnaire dialog to rate content without publishing. */
  onOpenQuestionnaire: VoidFunction;
  /** Opens the age-verification dialog for facial age estimation or ID verification. */
  onOpenAgeVerification: (method: TAgeVerificationMethod) => void;
  /**
   * The facial age estimation dialog, which opens over the checklist, is polling for verification.
   * The checklist should hold off its own verification polling meanwhile.
   */
  isAgeVerificationPolling: boolean;
  /** Opens the game details editor. */
  onOpenGameDetails: VoidFunction;
  /** Pending and error omit the checklist row. Incomplete and complete render it. */
  gameDetailsFulfillment: TGameDetailsFulfillment;
};

/**
 * Creator Hub can return `{ notices, content }` so notices render under the page header above the
 * status card, while `content` stays below it. A bare ReactNode is treated as content only.
 */
export type TPublishingAudienceReachSlots = {
  notices?: ReactNode;
  content: ReactNode;
};

/** Creator Hub only: rendered on the published status view. */
export type TPublishingAudienceReachRenderer = (
  props: TPublishingAudienceReachProps,
) => ReactNode | TPublishingAudienceReachSlots;

export type TPublishingViewTransition = 'none' | 'fadeIn';

export type TPublishingNotificationSeverity = 'error' | 'success';

/** Translated feedback for the host to present (toast, snackbar, inline alert, ...). */
export type TPublishingNotification = {
  severity: TPublishingNotificationSeverity;
  title: string;
  message?: string;
};

export type TPublishingNotificationHandler = (notification: TPublishingNotification) => void;

/** `rating` submits a content rating without publishing, then returns to the status view. */
export type TPublishingQuestionnairePurpose = 'publish' | 'rating';

type TAgeVerificationBaseDestination = 'configuring' | 'status' | 'unpublished';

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
  /** Starts a new verification session after the last one failed to start. */
  retryAgeVerification: VoidFunction;
  editGameDetails: VoidFunction;
  closeGameDetails: VoidFunction;
  /** Times a game details save made outside the editor, such as the questionnaire's. */
  gameDetailsOperationStarted: VoidFunction;
  gameDetailsOperationCompleted: (status: TPublishingOperationStatus) => void;
  inviteToPlaytest: VoidFunction;
  addMoreCollaborators: VoidFunction;
  cancelInviteToPlaytest: VoidFunction;
  inviteOperationStarted: VoidFunction;
  inviteOperationCompleted: (
    status: TPublishingOperationStatus,
    summary?: TInviteShareSummary,
  ) => void;
  close: VoidFunction;
  managePlaytesters: VoidFunction;
  manageGroupPlaytesters: VoidFunction;
  promoteWithAds: VoidFunction;
  reachPlayersUnder16: VoidFunction;
  manageReach: VoidFunction;
  openQuestionnaire: VoidFunction;
  openQuestionnaireForRating: VoidFunction;
  openAgeVerification: (method: TAgeVerificationMethod) => void;
  backFromQuestionnaire: () => Promise<void>;
  cancelQuestionnaire: () => Promise<void>;
  questionnaireSubmitted: () => Promise<void>;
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
    | 'isGroupTesterManagementEnabled'
  > & { isUnpublished: boolean };
  configuration: {
    experience: TPublishingExperience;
    iconUrl: string | undefined;
    publishStatusVariant: TPublishStatusVariant;
    releaseType: TPublishReleaseType | undefined;
    questionnaireChoice: TIntroChoice | undefined;
    questionnairePurpose: TPublishingQuestionnairePurpose;
    ageVerificationBaseDestination: TAgeVerificationBaseDestination;
    isPublishing: boolean;
    isAgeVerified: boolean;
    isAgeVerificationBlocked: boolean;
    isInvitingEarlyTesters: boolean;
    isAgeVerificationPolling: boolean;
    verificationMethod: TAgeVerificationMethod;
    verificationQrUrl: string | undefined;
    verificationSessionFailed: boolean;
    /** False when starting again can't help, such as during a verification cooldown. */
    canRetryAgeVerification: boolean;
    isWwwFallback: boolean;
    isUnrated: boolean;
    publishErrorKey: string | undefined;
  };
  gameDetails: TGameDetailsEditor;
  invite: Pick<TInviteProps, 'universeId' | 'userId' | 'onFriendsAvailability'> | undefined;
  host: {
    doNotShowPublishingModalAgain: boolean;
    onDoNotShowPublishingModalAgain: ((doNotShowPublishingModalAgain: boolean) => void) | undefined;
    onManageCollaborators: VoidFunction | undefined;
    onManageAccess: ((isGroupOwned: boolean, isUnrated: boolean) => void) | undefined;
    onTitleChanged: (title: string) => void;
    viewTransition: TPublishingViewTransition;
    renderQuestionnaire: TPublishingQuestionnaireRenderer | undefined;
    renderAudienceReach: TPublishingAudienceReachRenderer | undefined;
    useStudioV2Layout: boolean;
  };
};

type TAgeVerificationOrigin = 'invite' | 'publish' | 'identity';

const AgeVerificationOperationStatus = {
  [AgeVerificationPollingStopReason.Verified]: PublishingOperationStatus.Success,
  [AgeVerificationPollingStopReason.Timeout]: PublishingOperationStatus.Timeout,
  [AgeVerificationPollingStopReason.Error]: PublishingOperationStatus.Failure,
  [AgeVerificationPollingStopReason.Stopped]: PublishingOperationStatus.Failure,
} as const satisfies Record<TAgeVerificationPollingStopReason, TPublishingOperationStatus>;

const noop = () => {};
const noopIdentityVerified = () => Promise.resolve();

const PublishingNamespace = 'CreatorDashboard.Publishing';
// No key yet says how many days are left, so the cooldown reads as "try again later".
const VerificationCooldownTranslationKey = HttpStatusFallbackTranslationKey.TooManyRequests;
// Starting again returns the same answer for these until the account changes.
const NonRetryableVerificationStartKeys: ReadonlySet<string> = new Set([
  HttpStatusFallbackTranslationKey.Unauthorized,
  HttpStatusFallbackTranslationKey.Forbidden,
]);

const PublishingContext = createContext<TPublishingFlow | undefined>(undefined);

export type TPublishingProviderProps = PropsWithChildren<{
  platform?: TPublishingPlatform;
  onClose?: VoidFunction;
  onManageCollaborators?: VoidFunction;
  onManagePlaytesters?: (groupId?: number) => void;
  /** Whether group-owned early testers can be managed on Creator Hub; otherwise the row shows "Coming soon". */
  isGroupTesterManagementEnabled?: boolean;
  onPromoteWithAds?: (groupId?: number) => void;
  onReachPlayersUnder16?: (groupId?: number) => void;
  onManageReach?: (groupId?: number) => void;
  doNotShowPublishingModalAgain?: boolean;
  onDoNotShowPublishingModalAgain?: (doNotShowPublishingModalAgain: boolean) => void;
  onManageAccess?: (isGroupOwned: boolean, isUnrated: boolean) => void;
  renderQuestionnaire?: TPublishingQuestionnaireRenderer;
  renderAudienceReach?: TPublishingAudienceReachRenderer;
  onStartAgeVerification?: VoidFunction;
  onIdentityVerified?: () => Promise<void>;
  verificationMethod?: TAgeVerificationMethod;
  onTitleChanged?: (title: string) => void;
  viewTransition?: TPublishingViewTransition;
  onPlaytest?: (experienceUrl: string) => void;
  onOpenStudio?: (universeId: number, rootPlaceId: number) => void;
  /** Presents feedback, such as the early testers success toast, in the host's notification UI. */
  onNotify?: TPublishingNotificationHandler;
  useStudioV2Layout?: boolean;
}>;

export const PublishingProvider: FunctionComponent<TPublishingProviderProps> = ({
  platform = PublishingPlatform.Studio,
  onClose = noop,
  onManageCollaborators,
  onManagePlaytesters = noop,
  isGroupTesterManagementEnabled = false,
  onPromoteWithAds = noop,
  onReachPlayersUnder16 = noop,
  onManageReach = noop,
  doNotShowPublishingModalAgain = false,
  onDoNotShowPublishingModalAgain,
  onManageAccess,
  renderQuestionnaire,
  renderAudienceReach,
  onStartAgeVerification = noop,
  onIdentityVerified = noopIdentityVerified,
  verificationMethod: defaultVerificationMethod = 'facialAge',
  onTitleChanged = noop,
  viewTransition = 'none',
  onPlaytest = noop,
  onOpenStudio = noop,
  onNotify = noop,
  useStudioV2Layout = false,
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
    hasContentRating: hasServerContentRating,
    isGroupOwned = false,
    groupId,
  } = usePublishingData();
  const queryClient = useQueryClient();
  const telemetry = usePublishingTelemetry();
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const canSkipAgeVerification =
    skipAgeVerification ||
    (ageVerification.status !== undefined && ageVerification.status !== false);
  const [ageVerificationOrigin, setAgeVerificationOrigin] =
    useState<TAgeVerificationOrigin>('publish');
  const [verificationMethod, setVerificationMethod] =
    useState<TAgeVerificationMethod>(defaultVerificationMethod);
  const [ageVerificationBaseDestination, setAgeVerificationBaseDestination] =
    useState<TAgeVerificationBaseDestination>('status');
  const [hasCompletedQuestionnaire, setHasCompletedQuestionnaire] = useState(false);
  const hasContentRating = hasCompletedQuestionnaire || hasServerContentRating === true;
  // A simplified ("Content May Vary") rating still rates the experience for access changes, but it
  // doesn't change where the flow navigates.
  const [hasSubmittedSimplifiedRating, setHasSubmittedSimplifiedRating] = useState(false);
  const isUnrated =
    !hasContentRating && !hasSubmittedSimplifiedRating && hasServerContentRating === false;
  const pendingQuestionnaireContinuation = useRef(false);
  const questionnaireContinuationResolver = useRef<VoidFunction | null>(null);
  const hasAcceptedQuestionnaireSubmission = useRef(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      questionnaireContinuationResolver.current?.();
      questionnaireContinuationResolver.current = null;
    };
  }, []);
  const [state, setState] = useState<TPublishingFlowState>({
    step: 'status',
    editor: 'closed',
  });
  const [releaseType, setReleaseType] = useState<TPublishReleaseType | undefined>(
    currentReleaseType,
  );
  const [questionnaireChoice, setQuestionnaireChoice] = useState<TIntroChoice | undefined>();
  const questionnaireChoiceRef = useRef(questionnaireChoice);
  useEffect(() => {
    questionnaireChoiceRef.current = questionnaireChoice;
  }, [questionnaireChoice]);
  const [questionnairePurpose, setQuestionnairePurpose] =
    useState<TPublishingQuestionnairePurpose>('publish');
  const [publishErrorKey, setPublishErrorKey] = useState<string | undefined>();
  // Spans the whole publication, including gaps between requests, so its button stays loading.
  const [isPublishing, setIsPublishing] = useState(false);
  const inviteOperationStartedAt = useRef<number | null>(null);
  const gameDetailsOperationStartedAt = useRef<number | null>(null);
  const publishOperationStartedAt = useRef<number | null>(null);
  const ageVerificationOperationStartedAt = useRef<number | null>(null);
  const verificationPollActiveRef = useRef(false);
  const verificationAttemptRef = useRef(0);
  const [verificationQrUrl, setVerificationQrUrl] = useState<string | undefined>();
  const [verificationSessionFailed, setVerificationSessionFailed] = useState(false);
  const [isVerificationStartRetryable, setIsVerificationStartRetryable] = useState(true);
  const [isWwwFallback, setIsWwwFallback] = useState(false);
  const publishAwaitingAgeVerification = useRef(false);
  const hasCompletedFlow = useRef(false);
  const hasExitedFlow = useRef(false);
  const ratingSubmittedAt = useRef<number | null>(null);
  const hasSubmittedQuestionnaire = useRef(false);
  const stopAgeVerificationPolling = useRef(ageVerification.stopPolling);
  useEffect(() => {
    stopAgeVerificationPolling.current = ageVerification.stopPolling;
  }, [ageVerification.stopPolling]);

  const { mutateAsync: updateAudience } = useMutation({
    ...getUpdateUniverseAudienceMutationOptions(universeId, experience.rootPlaceId),
    networkMode: 'always',
  });
  const { mutateAsync: activateUniverse } = useMutation({
    ...getActivateUniverseMutationOptions(universeId),
    networkMode: 'always',
    onSuccess: () =>
      refreshAudienceReach(queryClient, universeId, experience.rootPlaceId, {
        hasSubmittedRating: hasSubmittedQuestionnaire.current,
      }),
  });
  const { mutateAsync: submitSimplifiedRating } = useMutation(
    getSubmitSimplifiedRatingMutationOptions(universeId),
  );

  const hasInitialized = useRef(false);
  useEffect(() => {
    if (hasInitialized.current) {
      return;
    }
    hasInitialized.current = true;
    telemetry.logFlowStarted();
    telemetry.logStepViewed({ step: PublishingStep.Initial });
  }, [telemetry]);

  const completeOperation = useCallback(
    (
      operation: TPublishingOperation,
      startedAt: number,
      status: TPublishingOperationStatus,
      inviteCounts?: TInviteOperationCounts,
    ) => {
      telemetry.logOperationCompleted(operation, Date.now() - startedAt, status, inviteCounts);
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
    onNotify({ severity: 'success', title: translate('Message.GameDetailsUpdated') });
    logBaseStepViewed();
    setState((currentState) => ({ ...currentState, editor: 'closed' }));
  }, [logBaseStepViewed, onNotify, translate]);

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
      publishAwaitingAgeVerification.current = false;
    },
    [completeOperation],
  );

  const exitFlow = useCallback(() => {
    if (hasCompletedFlow.current || hasExitedFlow.current) {
      return;
    }
    hasExitedFlow.current = true;
    stopAgeVerificationPolling.current();
    if (ageVerificationOperationStartedAt.current !== null) {
      completeOperation(
        PublishingOperation.FacialAgeEstimation,
        ageVerificationOperationStartedAt.current,
        PublishingOperationStatus.Failure,
      );
      ageVerificationOperationStartedAt.current = null;
    }
    if (publishAwaitingAgeVerification.current) {
      completePublishOperation(PublishingOperationStatus.Failure);
    }
    telemetry.logFlowExited();
  }, [completeOperation, completePublishOperation, telemetry]);

  useEffect(() => {
    if (platform !== PublishingPlatform.CreatorHub) {
      // Studio exits only from its close button, which ends the workflow first. Any other unmount
      // abandons it now, rather than when the next mount starts another.
      return telemetry.abandonWorkflow;
    }
    return exitFlow;
  }, [exitFlow, platform, telemetry]);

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
    if (!isMounted.current) {
      return;
    }
    hasCompletedFlow.current = true;
    telemetry.logFlowCompleted();
    telemetry.logStepViewed({ step: PublishingStep.Initial });
    setState({ step: 'status', editor: 'closed' });
  }, [telemetry]);

  const beginAgeVerificationPolling = useCallback(
    (method: TAgeVerificationMethod, origin: TAgeVerificationOrigin) => {
      const startedAt = Date.now();
      ageVerificationOperationStartedAt.current = startedAt;
      startOperation(PublishingOperation.FacialAgeEstimation);
      ageVerification.startPolling({
        idVerificationUserId:
          method === 'id' && experienceOwnerId !== undefined ? experienceOwnerId : undefined,
        onStopped: (reason) => {
          verificationPollActiveRef.current = false;
          if (ageVerificationOperationStartedAt.current !== startedAt) {
            return;
          }
          completeOperation(
            PublishingOperation.FacialAgeEstimation,
            startedAt,
            AgeVerificationOperationStatus[reason],
          );
          ageVerificationOperationStartedAt.current = null;
          if (reason !== AgeVerificationPollingStopReason.Verified) {
            return;
          }

          // Keep the screen in a publishing state from verification through publication.
          setIsPublishing(true);
          void (async () => {
            if (origin === 'identity') {
              await Promise.all([
                refreshVerificationStatus(queryClient, universeId),
                onIdentityVerified(),
              ]);
              if (!isMounted.current) {
                return;
              }
              telemetry.logStepViewed({ step: PublishingStep.Initial });
              setState({ step: 'status', editor: 'closed' });
              return;
            }

            const ageStatus = await queryClient.fetchQuery({
              ...getUniverseAgeEstimationStatusQueryOptions(universeId),
              staleTime: 0,
            });

            if (!isMounted.current) {
              return;
            }
            if (origin === 'invite') {
              if (ageStatus.canInvitePlaytesters) {
                setState({ step: 'invite', editor: 'closed' });
                return;
              }
              telemetry.logStepViewed({ step: PublishingStep.Initial });
              setPublishErrorKey(InviteAgeRequirementTranslationKey);
              setState({ step: 'status', editor: 'closed' });
              return;
            }

            try {
              publishAwaitingAgeVerification.current = false;
              await updateAudience(releaseTypeToAudiences('Public'));
              await activateUniverse();
              completePublishOperation(PublishingOperationStatus.Success);
              finishFlow();
            } catch (error) {
              completePublishOperation(PublishingOperationStatus.Failure);
              if (isMounted.current) {
                setPublishErrorKey(getPublishErrorTranslationKey(error));
                if (hasCompletedQuestionnaire) {
                  telemetry.logStepViewed({ step: PublishingStep.Initial });
                  setState({ step: 'status', editor: 'closed' });
                }
              }
            }
          })().finally(() => {
            if (isMounted.current) {
              setIsPublishing(false);
            }
          });
        },
      });
    },
    [
      activateUniverse,
      ageVerification,
      completeOperation,
      completePublishOperation,
      experienceOwnerId,
      finishFlow,
      hasCompletedQuestionnaire,
      onIdentityVerified,
      queryClient,
      startOperation,
      telemetry,
      universeId,
      updateAudience,
    ],
  );

  const startAgeVerification = useCallback(
    (method: TAgeVerificationMethod, origin: TAgeVerificationOrigin) => {
      if (verificationPollActiveRef.current || isAgeVerificationBlocked) {
        return;
      }
      const attempt = verificationAttemptRef.current + 1;
      verificationAttemptRef.current = attempt;
      const fail = (
        errorKey: string,
        isRetryable = !NonRetryableVerificationStartKeys.has(errorKey),
      ) => {
        if (!isMounted.current || verificationAttemptRef.current !== attempt) {
          return;
        }
        setVerificationSessionFailed(true);
        setIsVerificationStartRetryable(isRetryable);
        setIsWwwFallback(false);
        setPublishErrorKey(errorKey);
      };
      setVerificationSessionFailed(false);
      setIsWwwFallback(false);
      setVerificationQrUrl(undefined);
      void startPersonaVerificationSession(method)
        .then((session) => {
          if (!isMounted.current || verificationAttemptRef.current !== attempt) {
            return;
          }
          const qrUrl = getHostedVerificationQrUrl(session.verificationLink);
          if ((session.daysUntilNextVerification ?? 0) > 0) {
            fail(VerificationCooldownTranslationKey, false);
            return;
          }
          if (qrUrl === undefined) {
            fail(HttpStatusFallbackTranslationKey.Unexpected);
            return;
          }
          verificationPollActiveRef.current = true;
          setVerificationQrUrl(qrUrl);
          onStartAgeVerification();
          beginAgeVerificationPolling(method, origin);
        })
        .catch((error: unknown) => {
          fail(getHttpStatusFallbackTranslationKey(error));
        });
    },
    [beginAgeVerificationPolling, isAgeVerificationBlocked, onStartAgeVerification],
  );

  const finishOrVerifyAge = useCallback(() => {
    if (!isMounted.current) {
      return;
    }
    if (canSkipAgeVerification) {
      finishFlow();
      return;
    }
    // FAE is a dialog in Creator Hub, so retain the screen that initiated it underneath.
    setAgeVerificationBaseDestination(
      state.step === 'configuring' || state.step === 'questionnaire'
        ? 'configuring'
        : isUnpublished
          ? 'unpublished'
          : 'status',
    );
    setVerificationMethod(defaultVerificationMethod);
    setAgeVerificationOrigin('publish');
    telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
    setState({ step: 'ageVerification', editor: 'closed' });
    startAgeVerification(defaultVerificationMethod, 'publish');
  }, [
    canSkipAgeVerification,
    defaultVerificationMethod,
    finishFlow,
    isUnpublished,
    startAgeVerification,
    state.step,
    telemetry,
  ]);

  const publishPublicly = useCallback(
    async (submitRating: boolean, returnToStatusOnFailure = false) => {
      if (!isMounted.current) {
        return;
      }
      // Develop's gates can still see a rating submitted moments ago as missing.
      const isRatingPropagating =
        submitRating ||
        (ratingSubmittedAt.current !== null &&
          Date.now() - ratingSubmittedAt.current < RatingPropagationWindowMs);
      let developRequest: 'audience' | 'activation' | undefined;
      setIsPublishing(true);
      setPublishErrorKey(undefined);
      publishOperationStartedAt.current = Date.now();
      startOperation(PublishingOperation.Publish);
      try {
        if (submitRating) {
          await submitSimplifiedRating();
          ratingSubmittedAt.current = Date.now();
          // A submitted rating is authoritative for this mounted flow, even before its query
          // refreshes, so the cached unrated recommendations don't block later access changes.
          if (isMounted.current) {
            setHasSubmittedSimplifiedRating(true);
          }
          void queryClient.invalidateQueries({
            queryKey: getAgeRecommendationsQueryKey(universeId),
          });
        }
        if (!canSkipAgeVerification) {
          publishAwaitingAgeVerification.current = true;
          finishOrVerifyAge();
          return;
        }

        // Finish the publication once started, even if its host unmounts between requests.
        developRequest = 'audience';
        await updateAudience(releaseTypeToAudiences('Public'));
        developRequest = 'activation';
        await (isRatingPropagating
          ? retryActivationWhileRatingPropagates(() => activateUniverse())
          : activateUniverse());
        completePublishOperation(PublishingOperationStatus.Success);
        finishFlow();
      } catch (error) {
        completePublishOperation(
          isRatingPropagating &&
            developRequest !== undefined &&
            isRatingPropagationError(error, developRequest)
            ? PublishingOperationStatus.Timeout
            : PublishingOperationStatus.Failure,
        );
        if (isMounted.current) {
          setPublishErrorKey(getPublishErrorTranslationKey(error));
          if (returnToStatusOnFailure) {
            telemetry.logStepViewed({ step: PublishingStep.Initial });
            setState({ step: 'status', editor: 'closed' });
          }
        }
      } finally {
        if (isMounted.current) {
          setIsPublishing(false);
        }
      }
    },
    [
      activateUniverse,
      canSkipAgeVerification,
      completePublishOperation,
      finishFlow,
      finishOrVerifyAge,
      queryClient,
      startOperation,
      submitSimplifiedRating,
      telemetry,
      universeId,
      updateAudience,
    ],
  );

  const handlePublish = useCallback(async () => {
    if (!releaseType) {
      return;
    }
    telemetry.logActionClicked(PublishingAction.ReleaseOnRoblox);
    setPublishErrorKey(undefined);
    await publishPublicly(true);
  }, [publishPublicly, releaseType, telemetry]);

  // Already-rated Continue calls publishPublicly immediately, and canSkipAgeVerification is false
  // while the age-verification query is still loading. Wait for status the same way the
  // questionnaire continuation does so verified creators are not sent to FAE.
  const isWaitingForAgeVerification = hasContentRating && ageVerification.status === undefined;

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

  // A submitted rating is authoritative for this mounted flow, even before its query refreshes.
  // Stay on the questionnaire until publication settles so the flow navigates only once.
  const handleQuestionnaireSubmitted = useCallback(async () => {
    if (!isMounted.current || hasAcceptedQuestionnaireSubmission.current) {
      return;
    }
    hasAcceptedQuestionnaireSubmission.current = true;
    hasSubmittedQuestionnaire.current = true;
    telemetry.logActionClicked(PublishingAction.CompleteQuestionnaire);
    setHasCompletedQuestionnaire(true);
    ratingSubmittedAt.current = Date.now();
    void queryClient.invalidateQueries({ queryKey: getAgeRecommendationsQueryKey(universeId) });
    // Show the rating on the checklist. Not `refreshAudienceReach`, which also marks the cached
    // configuration as public.
    if (questionnairePurpose === 'rating') {
      // Rating only: the service assigns ratings asynchronously, so poll reach until it reflects
      // the submission, then return to status.
      const previousReach = await markAudienceReachRated(queryClient, universeId);
      void pollAudienceReachUntilRated(queryClient, universeId, previousReach);
      if (!isMounted.current) {
        return;
      }
      telemetry.logStepViewed({ step: PublishingStep.Initial });
      setState({ step: 'status', editor: 'closed' });
      return;
    }
    // Publishing re-marks and polls after its reach refresh, so don't wait before continuing.
    void markAudienceReachRated(queryClient, universeId);
    pendingQuestionnaireContinuation.current = true;
    await new Promise<void>((resolve) => {
      questionnaireContinuationResolver.current = resolve;
    });
  }, [queryClient, questionnairePurpose, telemetry, universeId]);

  useEffect(() => {
    if (!pendingQuestionnaireContinuation.current || ageVerification.status === undefined) {
      return;
    }
    pendingQuestionnaireContinuation.current = false;
    void publishPublicly(false, true).finally(() => {
      questionnaireContinuationResolver.current?.();
      questionnaireContinuationResolver.current = null;
    });
  }, [ageVerification.status, hasCompletedQuestionnaire, publishPublicly]);

  const leaveQuestionnaire = useCallback(
    async (action: typeof PublishingAction.Back | typeof PublishingAction.Cancel) => {
      telemetry.logActionClicked(action);
      // Rating-only questionnaires open from the status view, so they always return to it.
      if (questionnairePurpose === 'rating') {
        telemetry.logStepViewed({ step: PublishingStep.Initial });
        setState({ step: 'status', editor: 'closed' });
        return;
      }
      let hasCompletedRating = hasContentRating;
      try {
        // An existing fetch may be paused or retrying under the host's policy.
        await queryClient.cancelQueries({
          queryKey: getAgeRecommendationsQueryKey(universeId),
          exact: true,
        });
        const rating = await queryClient.fetchQuery({
          ...getAgeRecommendationsQueryOptions(universeId),
          staleTime: 0,
          networkMode: 'always',
          retry: false,
        });
        hasCompletedRating =
          hasCompletedQuestionnaire || hasContentRatingFromAgeRecommendations(rating, universeId);
      } catch {
        // A failed refresh must not erase known completion or treat an unknown rating as complete.
      }
      if (!isMounted.current) {
        return;
      }
      setPublishErrorKey(undefined);
      setQuestionnaireChoice(undefined);
      telemetry.logStepViewed({
        step: hasCompletedRating ? PublishingStep.Initial : PublishingStep.ContentRating,
      });
      setState({ step: hasCompletedRating ? 'status' : 'configuring', editor: 'closed' });
    },
    [
      hasCompletedQuestionnaire,
      hasContentRating,
      queryClient,
      questionnairePurpose,
      telemetry,
      universeId,
    ],
  );
  const handleBackFromQuestionnaire = useCallback(
    () => leaveQuestionnaire(PublishingAction.Back),
    [leaveQuestionnaire],
  );
  const handleCancelQuestionnaire = useCallback(
    () => leaveQuestionnaire(PublishingAction.Cancel),
    [leaveQuestionnaire],
  );

  const handleBackFromAgeVerification = useCallback(() => {
    ageVerification.stopPolling();
    verificationAttemptRef.current += 1;
    verificationPollActiveRef.current = false;
    setVerificationQrUrl(undefined);
    setVerificationSessionFailed(false);
    setIsWwwFallback(false);
    if (publishOperationStartedAt.current !== null) {
      completePublishOperation(PublishingOperationStatus.Failure);
    }
    // The V2 screen labels this button Cancel.
    telemetry.logActionClicked(useStudioV2Layout ? PublishingAction.Cancel : PublishingAction.Back);
    setPublishErrorKey(undefined);
    if (
      ageVerificationOrigin === 'invite' ||
      ageVerificationOrigin === 'identity' ||
      hasContentRating
    ) {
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
    useStudioV2Layout,
  ]);

  const handleContinueAgeVerification = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.Continue);
    setPublishErrorKey(undefined);
    if (verificationSessionFailed) {
      if (verificationPollActiveRef.current || isAgeVerificationBlocked) {
        return;
      }
      ageVerification.stopPolling();
      window.open(
        verificationMethod === 'id' ? getIdVerificationUrl() : getAgeVerificationUrl(),
        '_blank',
        'noopener,noreferrer',
      );
      setVerificationSessionFailed(false);
      setIsWwwFallback(true);
      verificationPollActiveRef.current = true;
      onStartAgeVerification();
      beginAgeVerificationPolling(verificationMethod, ageVerificationOrigin);
      return;
    }
    startAgeVerification(verificationMethod, ageVerificationOrigin);
  }, [
    ageVerification,
    ageVerificationOrigin,
    beginAgeVerificationPolling,
    isAgeVerificationBlocked,
    onStartAgeVerification,
    startAgeVerification,
    telemetry,
    verificationMethod,
    verificationSessionFailed,
  ]);

  const handleRetryAgeVerification = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.TryAgain);
    setPublishErrorKey(undefined);
    startAgeVerification(verificationMethod, ageVerificationOrigin);
  }, [ageVerificationOrigin, startAgeVerification, telemetry, verificationMethod]);

  const handleEditGameDetails = useCallback(() => {
    gameDetails.actions.reset();
    telemetry.logStepViewed({ step: PublishingStep.GameDetails });
    setState((currentState) => ({ ...currentState, editor: 'gameDetails' }));
  }, [gameDetails.actions, telemetry]);

  const beginPlaytesterInvite = useCallback(() => {
    setPublishErrorKey(undefined);
    if (ageVerification.status === false) {
      setVerificationMethod(defaultVerificationMethod);
      setAgeVerificationBaseDestination(isUnpublished ? 'unpublished' : 'status');
      setAgeVerificationOrigin('invite');
      telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
      setState({ step: 'ageVerification', editor: 'closed' });
      startAgeVerification(defaultVerificationMethod, 'invite');
      return;
    }
    setState({ step: 'invite', editor: 'closed' });
  }, [
    ageVerification.status,
    defaultVerificationMethod,
    isUnpublished,
    startAgeVerification,
    telemetry,
  ]);

  const handleInviteToPlaytest = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.InvitePlaytesters);
    beginPlaytesterInvite();
  }, [beginPlaytesterInvite, telemetry]);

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
    (status: TPublishingOperationStatus, summary?: TInviteShareSummary) => {
      const startedAt = inviteOperationStartedAt.current ?? Date.now();
      completeOperation(
        PublishingOperation.InvitePlaytesters,
        startedAt,
        status,
        summary === undefined
          ? undefined
          : { playtestersAdded: summary.added, playtestersRemoved: summary.removed },
      );
      inviteOperationStartedAt.current = null;
      if (status === PublishingOperationStatus.Success) {
        // An unchanged selection saves nothing, so there is nothing to confirm.
        if (summary !== undefined && (summary.added > 0 || summary.removed > 0)) {
          onNotify({ severity: 'success', title: translate('Message.EarlyTestersUpdated') });
        }
        telemetry.logStepViewed({ step: PublishingStep.Initial });
        setState({ step: 'status', editor: 'closed' });
      }
    },
    [completeOperation, onNotify, telemetry, translate],
  );

  const handlePromoteWithAds = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.PromoteAds);
    onPromoteWithAds(groupId);
  }, [groupId, onPromoteWithAds, telemetry]);

  const handleManagePlaytesters = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.ManagePlaytesters);
    if (platform === PublishingPlatform.Studio) {
      setPublishErrorKey(undefined);
      setState({ step: 'invite', editor: 'closed' });
      return;
    }
    beginPlaytesterInvite();
  }, [beginPlaytesterInvite, platform, telemetry]);

  const handleManageGroupPlaytesters = useCallback(() => {
    telemetry.logActionClicked(PublishingAction.ManagePlaytesters);
    onManagePlaytesters(groupId);
  }, [groupId, onManagePlaytesters, telemetry]);

  const handleManageOnCreatorHub = useCallback(
    (callback: (groupId?: number) => void) => {
      telemetry.logActionClicked(PublishingAction.ManageOnCreatorHub);
      callback(groupId);
    },
    [groupId, telemetry],
  );
  const handleReachPlayersUnder16 = useCallback(
    () => handleManageOnCreatorHub(onReachPlayersUnder16),
    [handleManageOnCreatorHub, onReachPlayersUnder16],
  );
  const handleManageReach = useCallback(
    () => handleManageOnCreatorHub(onManageReach),
    [handleManageOnCreatorHub, onManageReach],
  );
  const handleOpenQuestionnaire = useCallback(() => {
    if (!renderQuestionnaire) {
      return;
    }
    telemetry.logActionClicked(PublishingAction.Continue);
    telemetry.logStepViewed({ step: PublishingStep.Questionnaire });
    setPublishErrorKey(undefined);
    setQuestionnairePurpose('publish');
    hasAcceptedQuestionnaireSubmission.current = false;
    setState({ step: 'questionnaire', editor: 'closed' });
  }, [renderQuestionnaire, telemetry]);

  const handleOpenAgeVerification = useCallback(
    (method: TAgeVerificationMethod) => {
      setVerificationMethod(method);
      setAgeVerificationBaseDestination(isUnpublished ? 'unpublished' : 'status');
      setAgeVerificationOrigin('identity');
      setPublishErrorKey(undefined);
      telemetry.logStepViewed({ step: PublishingStep.FacialAgeEstimation });
      setState({ step: 'ageVerification', editor: 'closed' });
      startAgeVerification(method, 'identity');
    },
    [isUnpublished, startAgeVerification, telemetry],
  );

  const handleOpenQuestionnaireForRating = useCallback(() => {
    if (!renderQuestionnaire) {
      return;
    }
    telemetry.logActionClicked(PublishingAction.ReviewContentRating);
    telemetry.logStepViewed({ step: PublishingStep.Questionnaire });
    setPublishErrorKey(undefined);
    setQuestionnairePurpose('rating');
    hasAcceptedQuestionnaireSubmission.current = false;
    setState({ step: 'questionnaire', editor: 'closed' });
  }, [renderQuestionnaire, telemetry]);

  const handleClose = useCallback(() => {
    exitFlow();
    setPublishErrorKey(undefined);
    onClose();
  }, [exitFlow, onClose]);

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

  const handlePlaytestersViewed = useCallback(
    (hasFriends?: boolean) => {
      telemetry.logStepViewed({
        step: PublishingStep.Collaborators,
        tab: PublishingCollaboratorsTab.Playtesters,
        ...(hasFriends === undefined ? {} : { hasFriends }),
      });
    },
    [telemetry],
  );

  const handleSetQuestionnaireChoice = useCallback(
    (choice: TIntroChoice) => {
      setPublishErrorKey(undefined);
      if (questionnaireChoiceRef.current !== choice) {
        telemetry.logActionClicked(
          choice === 'yes'
            ? PublishingAction.RestrictedContentYes
            : PublishingAction.RestrictedContentNo,
        );
        questionnaireChoiceRef.current = choice;
      }
      setQuestionnaireChoice(choice);
    },
    [telemetry],
  );

  const actions = useMemo<TPublishingFlowActions>(
    () => ({
      beginPublishing: handleBeginPublishing,
      backFromConfiguring: handleBackFromConfiguring,
      publish: handlePublish,
      backFromAgeVerification: handleBackFromAgeVerification,
      continueAgeVerification: handleContinueAgeVerification,
      retryAgeVerification: handleRetryAgeVerification,
      editGameDetails: handleEditGameDetails,
      closeGameDetails: gameDetails.actions.close,
      gameDetailsOperationStarted: handleGameDetailsSaveStarted,
      gameDetailsOperationCompleted: handleGameDetailsSaveCompleted,
      inviteToPlaytest: handleInviteToPlaytest,
      addMoreCollaborators: handleAddMoreCollaborators,
      cancelInviteToPlaytest: handleCancelInviteToPlaytest,
      inviteOperationStarted: handleInviteOperationStarted,
      inviteOperationCompleted: handleInviteOperationCompleted,
      close: handleClose,
      managePlaytesters: handleManagePlaytesters,
      manageGroupPlaytesters: handleManageGroupPlaytesters,
      promoteWithAds: handlePromoteWithAds,
      reachPlayersUnder16: handleReachPlayersUnder16,
      manageReach: handleManageReach,
      openQuestionnaire: handleOpenQuestionnaire,
      openQuestionnaireForRating: handleOpenQuestionnaireForRating,
      openAgeVerification: handleOpenAgeVerification,
      backFromQuestionnaire: handleBackFromQuestionnaire,
      cancelQuestionnaire: handleCancelQuestionnaire,
      questionnaireSubmitted: handleQuestionnaireSubmitted,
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
      handleGameDetailsSaveCompleted,
      handleGameDetailsSaveStarted,
      handleInviteOperationCompleted,
      handleInviteOperationStarted,
      handleInviteToPlaytest,
      handleAddMoreCollaborators,
      handleManagePlaytesters,
      handleManageGroupPlaytesters,
      handleManageReach,
      handleOpenQuestionnaire,
      handleOpenQuestionnaireForRating,
      handleOpenAgeVerification,
      handleBackFromQuestionnaire,
      handleCancelQuestionnaire,
      handleQuestionnaireSubmitted,
      handleOpenStudio,
      handlePromoteWithAds,
      handlePublish,
      handleReachPlayersUnder16,
      handleRetryAgeVerification,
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
        isGroupTesterManagementEnabled,
      },
      configuration: {
        experience,
        iconUrl,
        publishStatusVariant,
        releaseType,
        questionnaireChoice,
        questionnairePurpose,
        ageVerificationBaseDestination,
        isPublishing: isPublishing || isWaitingForAgeVerification,
        isAgeVerified: canSkipAgeVerification,
        isAgeVerificationBlocked,
        isInvitingEarlyTesters: ageVerificationOrigin === 'invite',
        isAgeVerificationPolling: ageVerification.isPolling,
        verificationMethod,
        verificationQrUrl,
        verificationSessionFailed,
        canRetryAgeVerification: verificationSessionFailed && isVerificationStartRetryable,
        isWwwFallback,
        isUnrated,
        publishErrorKey,
      },
      gameDetails,
      invite:
        experienceOwnerId === undefined
          ? undefined
          : {
              universeId,
              userId: experienceOwnerId,
              onFriendsAvailability: handlePlaytestersViewed,
            },
      host: {
        doNotShowPublishingModalAgain,
        onDoNotShowPublishingModalAgain,
        onManageCollaborators,
        onManageAccess,
        onTitleChanged,
        viewTransition,
        renderQuestionnaire,
        renderAudienceReach,
        useStudioV2Layout,
      },
      platform,
    }),
    [
      actions,
      ageVerificationOrigin,
      ageVerificationBaseDestination,
      ageVerification.canInvitePlaytesters,
      ageVerification.isPolling,
      ageVerification.status,
      canSkipAgeVerification,
      experience,
      experienceOwnerId,
      experienceUrl,
      gameDetails,
      handlePlaytestersViewed,
      hasPlaytesters,
      isUnrated,
      iconUrl,
      isAgeVerificationBlocked,
      isAllAges,
      isGroupOwned,
      isGroupTesterManagementEnabled,
      isPrivate,
      isPublishing,
      isUnpublished,
      isWaitingForAgeVerification,
      onManageCollaborators,
      onManageAccess,
      doNotShowPublishingModalAgain,
      onDoNotShowPublishingModalAgain,
      onTitleChanged,
      platform,
      publishErrorKey,
      publishStatusVariant,
      questionnaireChoice,
      questionnairePurpose,
      renderAudienceReach,
      renderQuestionnaire,
      releaseType,
      verificationQrUrl,
      verificationSessionFailed,
      isVerificationStartRetryable,
      isWwwFallback,
      state,
      universeId,
      useStudioV2Layout,
      verificationMethod,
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
