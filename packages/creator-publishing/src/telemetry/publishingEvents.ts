import type { UnifiedLogger } from '@rbx/unified-logger';
import type { TPublishStatusVariant } from '../Publishing/status/PublishStatus';

export const PublishingPlatform = {
  CreatorHub: 'creatorHub',
  Studio: 'studio',
} as const;

export type TPublishingPlatform = (typeof PublishingPlatform)[keyof typeof PublishingPlatform];

export const PublishingEntryPoint = {
  FirstPublish: 'firstPublish',
  FollowupPublish: 'followupPublish',
  ManageAudience: 'manageAudience',
} as const;

export type TPublishingEntryPoint =
  (typeof PublishingEntryPoint)[keyof typeof PublishingEntryPoint];

export const PublishingDontShowAgainVariant = {
  Control: 'control',
  Treatment: 'treatment',
} as const;

export type TPublishingDontShowAgainVariant =
  (typeof PublishingDontShowAgainVariant)[keyof typeof PublishingDontShowAgainVariant];

export const PublishingAgeVerificationStatus = {
  Unknown: 'unknown',
} as const;

export type TPublishingAgeVerificationStatus =
  | boolean
  | (typeof PublishingAgeVerificationStatus)[keyof typeof PublishingAgeVerificationStatus];

export const PublishingStep = {
  Initial: 'initial',
  GameDetails: 'gameDetails',
  ContentRating: 'contentRating',
  Questionnaire: 'questionnaire',
  FacialAgeEstimation: 'facialAgeEstimation',
  Collaborators: 'collaborators',
} as const;

export const PublishingCollaboratorsTab = {
  Editors: 'editors',
  Playtesters: 'playtesters',
  Communities: 'communities',
} as const;

export type TPublishingStepViewedProperties =
  | {
      step:
        | typeof PublishingStep.Initial
        | typeof PublishingStep.GameDetails
        | typeof PublishingStep.ContentRating
        | typeof PublishingStep.Questionnaire
        | typeof PublishingStep.FacialAgeEstimation;
    }
  | {
      step: typeof PublishingStep.Collaborators;
      tab: (typeof PublishingCollaboratorsTab)[keyof typeof PublishingCollaboratorsTab];
      hasFriends?: boolean;
    };

export const PublishingAction = {
  AddMoreCollaborators: 'addMoreCollaborators',
  InvitePlaytesters: 'invitePlaytesters',
  ManagePlaytesters: 'managePlaytesters',
  ReleaseOnRoblox: 'releaseOnRoblox',
  PromoteAds: 'promoteAds',
  ManageOnCreatorHub: 'manageOnCreatorHub',
  Back: 'back',
  Cancel: 'cancel',
  Continue: 'continue',
  ReviewContentRating: 'reviewContentRating',
  RestrictedContentYes: 'restrictedContentYes',
  RestrictedContentNo: 'restrictedContentNo',
  CompleteQuestionnaire: 'completeQuestionnaire',
  DontShowAgain: 'dontShowAgain',
  TryAgain: 'tryAgain',
} as const;

export type TPublishingAction = (typeof PublishingAction)[keyof typeof PublishingAction];

export const PublishingOperation = {
  UpdateGameDetails: 'updateGameDetails',
  UploadIcon: 'uploadIcon',
  InvitePlaytesters: 'invitePlaytesters',
  Publish: 'publish',
  FacialAgeEstimation: 'facialAgeEstimation',
} as const;

export type TPublishingOperation = (typeof PublishingOperation)[keyof typeof PublishingOperation];

export const PublishingOperationStatus = {
  Success: 'success',
  Failure: 'failure',
  Timeout: 'timeout',
} as const;

export type TPublishingOperationStatus =
  (typeof PublishingOperationStatus)[keyof typeof PublishingOperationStatus];

export type TInviteOperationCounts = {
  playtestersAdded: number;
  playtestersRemoved: number;
};

/** Screen design generation; set only for the redesigned Studio screens. */
export type TPublishingUiVersion = 'v2';

export type TPublishingEventContext = {
  universeId: number;
  initialPublishState: TPublishStatusVariant;
  ageVerified: TPublishingAgeVerificationStatus;
  platform: TPublishingPlatform;
  entryPoint?: TPublishingEntryPoint;
  dontShowAgainVariant?: TPublishingDontShowAgainVariant;
  uiVersion?: TPublishingUiVersion;
};

export type PublishingTelemetryLogger = Pick<UnifiedLogger, 'logClickEvent' | 'logImpressionEvent'>;

export const PublishingDontShowAgainTreatment = {
  ShowCheckbox: 'showCheckbox',
} as const;

export type TPublishingDontShowAgainTreatment =
  (typeof PublishingDontShowAgainTreatment)[keyof typeof PublishingDontShowAgainTreatment];

export const PUBLISHING_FLOW_STARTED_EVENT = 'PublishingFlowStarted';
export const PUBLISHING_STEP_VIEWED_EVENT = 'PublishingStepViewed';
export const PUBLISHING_DONT_SHOW_AGAIN_IMPRESSION_EVENT = 'PublishingDontShowAgainImpression';
export const PUBLISHING_ACTION_CLICKED_EVENT = 'PublishingActionClicked';
export const PUBLISHING_OPERATION_STARTED_EVENT = 'PublishingOperationStarted';
export const PUBLISHING_OPERATION_COMPLETED_EVENT = 'PublishingOperationCompleted';
export const PUBLISHING_FLOW_EXITED_EVENT = 'PublishingFlowExited';
export const PUBLISHING_FLOW_COMPLETED_EVENT = 'PublishingFlowCompleted';

const PublishingEventSchemaVersion = '1';

const getCommonParameters = (context: TPublishingEventContext): Record<string, string> => ({
  schemaVersion: PublishingEventSchemaVersion,
  universeId: String(context.universeId),
  initialPublishState: context.initialPublishState,
  ageVerified: String(context.ageVerified),
  platform: context.platform,
  ...(context.entryPoint === undefined ? {} : { entryPoint: context.entryPoint }),
  ...(context.dontShowAgainVariant === undefined
    ? {}
    : { dontShowAgainVariant: context.dontShowAgainVariant }),
  // Shipped arm from the questionnaire experiment. DSA still splits on this parameter.
  questionnaireTreatment: '2',
  ...(context.uiVersion === undefined ? {} : { uiVersion: context.uiVersion }),
});

export const logPublishingFlowStarted = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
): void => {
  logger.logImpressionEvent({
    eventName: PUBLISHING_FLOW_STARTED_EVENT,
    parameters: getCommonParameters(context),
  });
};

export const logPublishingStepViewed = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  properties: TPublishingStepViewedProperties,
): void => {
  const parameters: Record<string, string> = {
    ...getCommonParameters(context),
    step: properties.step,
  };
  if (properties.step === PublishingStep.Collaborators) {
    parameters.tab = properties.tab;
    if (properties.hasFriends !== undefined) {
      parameters.hasFriends = properties.hasFriends ? 'true' : 'false';
    }
  }
  logger.logImpressionEvent({
    eventName: PUBLISHING_STEP_VIEWED_EVENT,
    parameters,
  });
};

export const logPublishingDontShowAgainImpression = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  treatment: TPublishingDontShowAgainTreatment,
): void => {
  logger.logImpressionEvent({
    eventName: PUBLISHING_DONT_SHOW_AGAIN_IMPRESSION_EVENT,
    parameters: {
      ...getCommonParameters(context),
      treatment,
    },
  });
};

export const logPublishingActionClicked = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  action: TPublishingAction,
  checked?: boolean,
): void => {
  const parameters: Record<string, string> = {
    ...getCommonParameters(context),
    action,
  };
  if (action === PublishingAction.DontShowAgain && checked !== undefined) {
    parameters.checked = String(checked);
  }
  logger.logClickEvent({
    eventName: PUBLISHING_ACTION_CLICKED_EVENT,
    parameters,
  });
};

export const logPublishingOperationStarted = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  operation: TPublishingOperation,
): void => {
  logger.logImpressionEvent({
    eventName: PUBLISHING_OPERATION_STARTED_EVENT,
    parameters: {
      ...getCommonParameters(context),
      operation,
    },
  });
};

const nonnegativeInteger = (value: number): string => String(Math.max(Math.round(value), 0));

export const logPublishingOperationCompleted = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  operation: TPublishingOperation,
  duration: number,
  status: TPublishingOperationStatus,
  inviteCounts?: TInviteOperationCounts,
): void => {
  const parameters: Record<string, string> = {
    ...getCommonParameters(context),
    operation,
    duration: nonnegativeInteger(duration),
    status,
  };
  if (operation === PublishingOperation.InvitePlaytesters && inviteCounts !== undefined) {
    parameters.playtestersAdded = nonnegativeInteger(inviteCounts.playtestersAdded);
    parameters.playtestersRemoved = nonnegativeInteger(inviteCounts.playtestersRemoved);
  }
  logger.logImpressionEvent({
    eventName: PUBLISHING_OPERATION_COMPLETED_EVENT,
    parameters,
  });
};

export const logPublishingFlowExited = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
): void => {
  logger.logClickEvent({
    eventName: PUBLISHING_FLOW_EXITED_EVENT,
    parameters: getCommonParameters(context),
  });
};

export const logPublishingFlowCompleted = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
): void => {
  logger.logImpressionEvent({
    eventName: PUBLISHING_FLOW_COMPLETED_EVENT,
    parameters: getCommonParameters(context),
  });
};
