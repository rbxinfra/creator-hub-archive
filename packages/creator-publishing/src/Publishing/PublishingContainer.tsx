import React, { type FunctionComponent, useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import {
  PublishingPlatform,
  type PublishingTelemetryLogger,
  type TPublishingPlatform,
} from '../telemetry/publishingEvents';
import { resolvePublishingLogger } from '../telemetry/publishingLogger';
import Publishing, { type TPublishingResize } from './Publishing';
import PublishingDataContainer, { type TPublishingData } from './PublishingDataContainer';

export type TPublishingContainerProps = {
  platform?: TPublishingPlatform;
  unifiedLoggerClient?: PublishingTelemetryLogger;
  onClose?: VoidFunction;
  onManagePlaytesters?: VoidFunction;
  onPromoteWithAds?: VoidFunction;
  onReachPlayersUnder16?: VoidFunction;
  onManageReach?: VoidFunction;
  onOpenQuestionnaire?: (canSkipAgeVerification: boolean) => void;
  onStartAgeVerification?: VoidFunction;
  onResize?: (size: TPublishingResize) => void;
  onTitleChanged?: (title: string) => void;
  onPlaytest?: (experienceUrl: string) => void;
  onOpenStudio?: (universeId: number, rootPlaceId: number) => void;
};

const PublishingContainer: FunctionComponent<TPublishingContainerProps> = ({
  platform = PublishingPlatform.Studio,
  unifiedLoggerClient,
  onClose,
  onManagePlaytesters,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  onOpenQuestionnaire,
  onStartAgeVerification,
  onResize,
  onTitleChanged,
  onPlaytest,
  onOpenStudio,
}) => {
  const router = useRouter();
  const id = router.isReady && typeof router.query.id === 'string' ? router.query.id : null;
  const universeId = id === null ? null : Number(id);
  const resolvedUnifiedLoggerClient = useMemo<PublishingTelemetryLogger>(
    () => resolvePublishingLogger(unifiedLoggerClient, process.env.robloxSiteDomain),
    [unifiedLoggerClient],
  );
  const renderPublishing = useCallback(
    (publishingData: TPublishingData) => (
      <Publishing
        {...publishingData}
        platform={platform}
        onClose={onClose}
        onManagePlaytesters={onManagePlaytesters}
        onPromoteWithAds={onPromoteWithAds}
        onReachPlayersUnder16={onReachPlayersUnder16}
        onManageReach={onManageReach}
        onOpenQuestionnaire={onOpenQuestionnaire}
        onStartAgeVerification={onStartAgeVerification}
        onResize={onResize}
        onTitleChanged={onTitleChanged}
        onPlaytest={onPlaytest}
        onOpenStudio={onOpenStudio}
      />
    ),
    [
      platform,
      onClose,
      onManagePlaytesters,
      onManageReach,
      onOpenQuestionnaire,
      onPromoteWithAds,
      onReachPlayersUnder16,
      onResize,
      onStartAgeVerification,
      onTitleChanged,
      onPlaytest,
      onOpenStudio,
    ],
  );

  if (!universeId || !Number.isInteger(universeId)) {
    return null;
  }

  return (
    <PublishingDataContainer
      universeId={universeId}
      platform={platform}
      unifiedLoggerClient={resolvedUnifiedLoggerClient}>
      {renderPublishing}
    </PublishingDataContainer>
  );
};

export default withTranslation(PublishingContainer, [
  'CreatorDashboard.Publishing',
  'CreatorDashboard.ConfigureItem',
  'CreatorDashboard.Controls',
  'CreatorDashboard.Creations',
  'CreatorDashboard.DeveloperQuestionnaire',
  'CreatorDashboard.Error',
  'Experience.Genre',
]);
