import type { UnifiedLogger } from '@rbx/unified-logger';
import type { TPublishStatusVariant } from '../Publishing/status/PublishStatus';

export const PublishingPlatform = {
  CreatorHub: 'creatorHub',
  Studio: 'studio',
} as const;

export type TPublishingPlatform = (typeof PublishingPlatform)[keyof typeof PublishingPlatform];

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

export type TPublishingEventContext = {
  initialPublishState: TPublishStatusVariant;
  ageVerified: TPublishingAgeVerificationStatus;
  platform: TPublishingPlatform;
};

export type PublishingTelemetryLogger = Pick<UnifiedLogger, 'logClickEvent' | 'logImpressionEvent'>;

export const PUBLISHING_FLOW_STARTED_EVENT = 'PublishingFlowStarted';
export const PUBLISHING_STEP_VIEWED_EVENT = 'PublishingStepViewed';
export const PUBLISHING_ACTION_CLICKED_EVENT = 'PublishingActionClicked';
export const PUBLISHING_OPERATION_STARTED_EVENT = 'PublishingOperationStarted';
export const PUBLISHING_OPERATION_COMPLETED_EVENT = 'PublishingOperationCompleted';
export const PUBLISHING_FLOW_EXITED_EVENT = 'PublishingFlowExited';
export const PUBLISHING_FLOW_COMPLETED_EVENT = 'PublishingFlowCompleted';

const PublishingEventSchemaVersion = '1';

const getCommonParameters = (context: TPublishingEventContext): Record<string, string> => ({
  schemaVersion: PublishingEventSchemaVersion,
  initialPublishState: context.initialPublishState,
  ageVerified: String(context.ageVerified),
  platform: context.platform,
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
  logger.logImpressionEvent({
    eventName: PUBLISHING_STEP_VIEWED_EVENT,
    parameters: {
      ...getCommonParameters(context),
      ...properties,
    },
  });
};

export const logPublishingActionClicked = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  action: TPublishingAction,
): void => {
  logger.logClickEvent({
    eventName: PUBLISHING_ACTION_CLICKED_EVENT,
    parameters: {
      ...getCommonParameters(context),
      action,
    },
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

export const logPublishingOperationCompleted = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
  operation: TPublishingOperation,
  duration: number,
  status: TPublishingOperationStatus,
): void => {
  logger.logImpressionEvent({
    eventName: PUBLISHING_OPERATION_COMPLETED_EVENT,
    parameters: {
      ...getCommonParameters(context),
      operation,
      duration: String(Math.max(Math.round(duration), 0)),
      status,
    },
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
