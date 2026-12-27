import {
  creatorPublishing,
  type PublishingParams,
} from '@rbx/barista-telemetry/creator-publishing';
import {
  PublishingAgeVerificationStatus,
  PublishingStep,
  type PublishingTelemetryLogger,
  type TPublishingAgeVerificationStatus,
  type TPublishingEventContext,
  type TPublishingStepViewedProperties,
} from './publishingEvents';

// The flow as a barista-telemetry workflow, which sends `Publishing_Transition` on every move
// between steps. It runs beside the flow's own events, which it doesn't replace yet, while the two
// are compared. Its instance is per tab, not per tracker, so a tracker for each call is the same one.

const getAgeVerified = (
  ageVerified: TPublishingAgeVerificationStatus,
): PublishingParams['ageVerified'] => {
  if (ageVerified === PublishingAgeVerificationStatus.Unknown) {
    return 'unknown';
  }
  return ageVerified ? 'true' : 'false';
};

const getPublishingWorkflowParams = (context: TPublishingEventContext): PublishingParams => ({
  platform: context.platform,
  initialPublishState: context.initialPublishState,
  universeId: context.universeId,
  ageVerified: getAgeVerified(context.ageVerified),
  ...(context.uiVersion === undefined ? {} : { uiVersion: context.uiVersion }),
});

export const startPublishingWorkflow = (
  logger: PublishingTelemetryLogger,
  context: TPublishingEventContext,
): void => {
  creatorPublishing(logger).publishing.start(
    PublishingStep.Initial,
    getPublishingWorkflowParams(context),
  );
};

export const stepPublishingWorkflow = (
  logger: PublishingTelemetryLogger,
  properties: TPublishingStepViewedProperties,
): void => {
  const { publishing } = creatorPublishing(logger);
  if (properties.step === PublishingStep.Collaborators) {
    publishing.step(properties.step, { tab: properties.tab, hasFriends: properties.hasFriends });
    return;
  }
  publishing.step(properties.step);
};

export const exitPublishingWorkflow = (logger: PublishingTelemetryLogger): void => {
  creatorPublishing(logger).publishing.end('exited');
};

export const completePublishingWorkflow = (logger: PublishingTelemetryLogger): void => {
  creatorPublishing(logger).publishing.end('published');
};

// The legacy events have no counterpart: the flow went away without an exit or a completion.
export const abandonPublishingWorkflow = (logger: PublishingTelemetryLogger): void => {
  creatorPublishing(logger).publishing.abandon();
};
