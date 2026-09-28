import React, { type FunctionComponent, useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import {
  PublishingPlatform,
  type PublishingTelemetryLogger,
  type TPublishingPlatform,
} from '../telemetry/publishingEvents';
import { resolvePublishingLogger } from '../telemetry/publishingLogger';
import {
  PublishingProvider,
  type TPublishingInitialStep,
  type TPublishingViewTransition,
} from './contexts/PublishingContext';
import { PublishingDataProvider } from './contexts/PublishingDataContext';
import CreatorHubPublishingView from './views/CreatorHubPublishingView';
import StudioPublishingView from './views/StudioPublishingView';

export type TPublishingResize = {
  width?: number;
  height?: number;
};

export type { TPublishingViewTransition };

const CONTENT_RATING_STEP = 'contentRating';

export type TPublishingContainerProps = {
  platform?: TPublishingPlatform;
  unifiedLoggerClient?: PublishingTelemetryLogger;
  onClose?: VoidFunction;
  onManageCollaborators?: VoidFunction;
  onManagePlaytesters?: VoidFunction;
  onPromoteWithAds?: VoidFunction;
  onReachPlayersUnder16?: VoidFunction;
  onManageReach?: VoidFunction;
  onOpenQuestionnaire?: (canSkipAgeVerification: boolean) => void;
  onStartAgeVerification?: VoidFunction;
  onResize?: (size: TPublishingResize) => void;
  onTitleChanged?: (title: string) => void;
  viewTransition?: TPublishingViewTransition;
  onPlaytest?: (experienceUrl: string) => void;
  onOpenStudio?: (universeId: number, rootPlaceId: number) => void;
};

const PublishingFlow: FunctionComponent<TPublishingContainerProps & { universeId: number }> = ({
  universeId,
  platform = PublishingPlatform.Studio,
  unifiedLoggerClient,
  onClose,
  onManageCollaborators,
  onManagePlaytesters,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  onOpenQuestionnaire,
  onStartAgeVerification,
  onTitleChanged,
  viewTransition,
  onPlaytest,
  onOpenStudio,
}) => {
  const router = useRouter();
  // This component mounts only after the route is ready, and is keyed by universe. Keep the
  // entry request stable while data loads and after its query parameter has been consumed.
  const [initialStep] = useState<TPublishingInitialStep>(() =>
    router.query.step === CONTENT_RATING_STEP ? 'configuring' : 'status',
  );
  const resolvedUnifiedLoggerClient = useMemo<PublishingTelemetryLogger>(
    () => resolvePublishingLogger(unifiedLoggerClient, process.env.robloxSiteDomain),
    [unifiedLoggerClient],
  );

  const handleInitialStepApplied = useCallback(() => {
    if (router.query.step !== CONTENT_RATING_STEP) {
      return;
    }
    const query = { ...router.query };
    delete query.step;
    void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true });
  }, [router]);
  const View =
    platform === PublishingPlatform.CreatorHub ? CreatorHubPublishingView : StudioPublishingView;

  return (
    <PublishingDataProvider
      universeId={universeId}
      platform={platform}
      waitForContentRating={initialStep === 'configuring'}
      unifiedLoggerClient={resolvedUnifiedLoggerClient}>
      <PublishingProvider
        platform={platform}
        onClose={onClose}
        onManageCollaborators={onManageCollaborators}
        onManagePlaytesters={onManagePlaytesters}
        onPromoteWithAds={onPromoteWithAds}
        onReachPlayersUnder16={onReachPlayersUnder16}
        onManageReach={onManageReach}
        onOpenQuestionnaire={onOpenQuestionnaire}
        onStartAgeVerification={onStartAgeVerification}
        onTitleChanged={onTitleChanged}
        viewTransition={viewTransition}
        onPlaytest={onPlaytest}
        onOpenStudio={onOpenStudio}
        initialStep={initialStep}
        onInitialStepApplied={handleInitialStepApplied}>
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

export default withTranslation(PublishingContainer, [
  'CreatorDashboard.Publishing',
  'CreatorDashboard.ConfigureItem',
  'CreatorDashboard.Controls',
  'CreatorDashboard.Creations',
  'CreatorDashboard.PlaceThumbnails',
  'CreatorDashboard.DeveloperQuestionnaire',
  'CreatorDashboard.Error',
  'Experience.Genre',
]);
