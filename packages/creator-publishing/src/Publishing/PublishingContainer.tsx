import React, { type FunctionComponent, useMemo } from 'react';
import { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import {
  PublishingPlatform,
  type PublishingTelemetryLogger,
  type TPublishingDontShowAgainVariant,
  type TPublishingEntryPoint,
  type TPublishingPlatform,
} from '../telemetry/publishingEvents';
import { resolvePublishingLogger } from '../telemetry/publishingLogger';
import type { TAgeVerificationMethod } from './age-verification/getAgeVerificationUrl';
import {
  PublishingProvider,
  type TPublishingAudienceReach,
  type TPublishingAudienceReachProps,
  type TPublishingAudienceReachRenderer,
  type TPublishingAudienceReachSlots,
  type TPublishingNotification,
  type TPublishingNotificationHandler,
  type TPublishingQuestionnaireRenderer,
  type TPublishingViewTransition,
} from './contexts/PublishingContext';
import { PublishingDataProvider } from './contexts/PublishingDataContext';
import CreatorHubPublishingView from './views/CreatorHubPublishingView';
import StudioPublishingView from './views/StudioPublishingView';

export { refreshVerificationStatus } from '../queries/coreContentQueries';
export { universeConfigurationQueryKeys } from '../queries/developQueries';
export { PublishingAccessDeniedError } from './PublishingAccessDeniedError';
export {
  PublishingDontShowAgainVariant,
  PublishingEntryPoint,
} from '../telemetry/publishingEvents';
export type {
  TPublishingDontShowAgainVariant,
  TPublishingEntryPoint,
} from '../telemetry/publishingEvents';

export type TPublishingResize = {
  width?: number;
  height?: number;
};

export type {
  TPublishingAudienceReach,
  TPublishingAudienceReachProps,
  TPublishingAudienceReachRenderer,
  TPublishingAudienceReachSlots,
  TPublishingNotification,
  TPublishingNotificationHandler,
  TPublishingQuestionnaireRenderer,
  TPublishingViewTransition,
};

export type TPublishingContainerProps = {
  platform?: TPublishingPlatform;
  unifiedLoggerClient?: PublishingTelemetryLogger;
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
  /** Creator Hub only: opens the host's access-management dialog. */
  onManageAccess?: (isGroupOwned: boolean, isUnrated: boolean) => void;
  renderQuestionnaire?: TPublishingQuestionnaireRenderer;
  /** Creator Hub only: rendered below the published status view. */
  renderAudienceReach?: TPublishingAudienceReachRenderer;
  onStartAgeVerification?: VoidFunction;
  onIdentityVerified?: () => Promise<void>;
  verificationMethod?: TAgeVerificationMethod;
  onResize?: (size: TPublishingResize) => void;
  onTitleChanged?: (title: string) => void;
  viewTransition?: TPublishingViewTransition;
  onPlaytest?: (experienceUrl: string) => void;
  onOpenStudio?: (universeId: number, rootPlaceId: number) => void;
  /** Presents translated feedback (e.g. early testers saved) in the host's notification UI. */
  onNotify?: TPublishingNotificationHandler;
  /** Studio only: the V2 screen designs and window titles; publishing events add `uiVersion`. */
  useStudioV2Layout?: boolean;
  /** Entry point that opened the publishing webview; publishing events add `entryPoint`. */
  entryPoint?: TPublishingEntryPoint;
  /** Studio only: experiment arm supplied by Studio while the rollout is active. */
  dontShowAgainVariant?: TPublishingDontShowAgainVariant;
};

const PublishingFlow: FunctionComponent<TPublishingContainerProps & { universeId: number }> = ({
  universeId,
  platform = PublishingPlatform.Studio,
  unifiedLoggerClient,
  onClose,
  onManageCollaborators,
  onManagePlaytesters,
  isGroupTesterManagementEnabled,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  doNotShowPublishingModalAgain,
  onDoNotShowPublishingModalAgain,
  onManageAccess,
  renderQuestionnaire,
  renderAudienceReach,
  onStartAgeVerification,
  onIdentityVerified,
  verificationMethod,
  onTitleChanged,
  viewTransition,
  onPlaytest,
  onOpenStudio,
  onNotify,
  useStudioV2Layout = false,
  entryPoint,
  dontShowAgainVariant,
}) => {
  const resolvedUnifiedLoggerClient = useMemo<PublishingTelemetryLogger>(
    () => resolvePublishingLogger(unifiedLoggerClient, process.env.robloxSiteDomain),
    [unifiedLoggerClient],
  );

  const View =
    platform === PublishingPlatform.CreatorHub ? CreatorHubPublishingView : StudioPublishingView;

  return (
    <PublishingDataProvider
      universeId={universeId}
      platform={platform}
      unifiedLoggerClient={resolvedUnifiedLoggerClient}
      uiVersion={useStudioV2Layout ? 'v2' : undefined}
      entryPoint={entryPoint}
      dontShowAgainVariant={dontShowAgainVariant}>
      <PublishingProvider
        platform={platform}
        onClose={onClose}
        onManageCollaborators={onManageCollaborators}
        onManagePlaytesters={onManagePlaytesters}
        isGroupTesterManagementEnabled={isGroupTesterManagementEnabled}
        onPromoteWithAds={onPromoteWithAds}
        onReachPlayersUnder16={onReachPlayersUnder16}
        onManageReach={onManageReach}
        doNotShowPublishingModalAgain={doNotShowPublishingModalAgain}
        onDoNotShowPublishingModalAgain={onDoNotShowPublishingModalAgain}
        onManageAccess={onManageAccess}
        renderQuestionnaire={renderQuestionnaire}
        renderAudienceReach={renderAudienceReach}
        onStartAgeVerification={onStartAgeVerification}
        onIdentityVerified={onIdentityVerified}
        verificationMethod={verificationMethod}
        onTitleChanged={onTitleChanged}
        viewTransition={viewTransition}
        onPlaytest={onPlaytest}
        onOpenStudio={onOpenStudio}
        onNotify={onNotify}
        useStudioV2Layout={useStudioV2Layout}>
        <View />
      </PublishingProvider>
    </PublishingDataProvider>
  );
};

const PublishingContainer: FunctionComponent<TPublishingContainerProps> = (props) => {
  const router = useRouter();
  const id = router.isReady && typeof router.query.id === 'string' ? router.query.id : null;
  const universeId = id === null ? null : Number(id);

  if (!universeId || !Number.isInteger(universeId)) {
    return null;
  }

  return <PublishingFlow key={universeId} {...props} universeId={universeId} />;
};

const PublishingTranslationNamespaces: string[] = [
  'CreatorDashboard.Publishing',
  'CreatorDashboard.ConfigureItem',
  'CreatorDashboard.Controls',
  'CreatorDashboard.Creations',
  'CreatorDashboard.PlaceThumbnails',
  'CreatorDashboard.DeveloperQuestionnaire',
  'CreatorDashboard.Error',
  'Experience.Genre',
];

const AudienceReachPublishingContainer = withTranslation(PublishingContainer, [
  ...PublishingTranslationNamespaces,
  'CreatorDashboard.AudienceReach',
]);
const StudioPublishingContainer = withTranslation(
  PublishingContainer,
  PublishingTranslationNamespaces,
);

const TranslatedPublishingContainer: FunctionComponent<TPublishingContainerProps> = (props) =>
  props.platform === PublishingPlatform.CreatorHub || props.useStudioV2Layout ? (
    <AudienceReachPublishingContainer {...props} />
  ) : (
    <StudioPublishingContainer {...props} />
  );

export default TranslatedPublishingContainer;
