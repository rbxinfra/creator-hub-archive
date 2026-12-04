import { Component, Suspense, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { ErrorBoundary } from '@sentry/nextjs';
import { useQueryClient } from '@tanstack/react-query';
import LoadError from '@rbx/creator-publishing/LoadError';
import Publishing, { PublishingAccessDeniedError } from '@rbx/creator-publishing/Publishing';
import type {
  TPublishingAudienceReachRenderer,
  TPublishingContainerProps,
  TPublishingQuestionnaireRenderer,
} from '@rbx/creator-publishing/Publishing';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { enableEarlyTestersUserOwnedGame } from '@generated/flags/creatorGameops';
import { enableGroupGameEarlyTesters } from '@generated/flags/groups';
import { openChangeAccessDialog } from '@modules/audience-reach/v2/components/ChangeAccessDialog';
import AudienceReachV3Container from '@modules/audience-reach/v3/components/AudienceReachV3Container';
import AudienceReachNoticesView from '@modules/audience-reach/v3/components/AudienceReachV3Notices';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import CreatorHubPublishingQuestionnaire from '@modules/creations/publishing/components/CreatorHubPublishingQuestionnaire';
import usePublishingQuestionnaireV2Gate from '@modules/creations/publishing/hooks/usePublishingQuestionnaireV2Gate';
import showPublishingNotification from '@modules/creations/publishing/utils/showPublishingNotification';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import useStudioEditPlaceLauncher from '@modules/miscellaneous/hooks/useStudioEditPlaceLauncher';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { creatorEligibilityQueryKeyPrefix } from '@modules/publishing-permissions/hooks/useCreatorEligibility';

const publishingPermissionsPath = '/settings/eligibility/publishing-permissions';
const creatorHubPlatform = 'creatorHub' satisfies NonNullable<
  TPublishingContainerProps['platform']
>;
const refreshPage = () => window.location.reload();

type TPublishingAccessBoundaryState = {
  error: unknown;
};

// Error boundaries have to be classes. This one keeps a full-page permission failure off the
// load-error boundary, and rethrows anything else so that boundary still handles it.
class PublishingAccessBoundary extends Component<
  { children: ReactNode },
  TPublishingAccessBoundaryState
> {
  state: TPublishingAccessBoundaryState = { error: undefined };

  static getDerivedStateFromError(error: unknown): TPublishingAccessBoundaryState {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (error instanceof PublishingAccessDeniedError) {
      return <AccessDeniedPage />;
    }
    if (error instanceof Error) {
      throw error;
    }
    if (error !== undefined) {
      throw new Error('Publishing failed to load.', { cause: error });
    }
    return this.props.children;
  }
}
// Its own boundary keeps a checklist failure from replacing the publishing view.
const renderAudienceReach: TPublishingAudienceReachRenderer = (props) => ({
  notices: (
    <ErrorBoundary fallback={<div />}>
      <AudienceReachNoticesView {...props} />
    </ErrorBoundary>
  ),
  content: (
    <ErrorBoundary fallback={<div />}>
      <AudienceReachV3Container {...props} />
    </ErrorBoundary>
  ),
});

const PublishingPage: NextLayoutPage = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { canConfigure, isLoadingGame } = useCurrentGame();
  const { launch: openStudio, dialog: studioDialog } = useStudioEditPlaceLauncher();
  const { ready: isGroupEarlyTestersFlagReady, value: isGroupEarlyTestersEnabled } = useFlag(
    enableGroupGameEarlyTesters,
  );
  const { ready: isEarlyTestersFlagReady, value: isEarlyTestersEnabled } = useFlag(
    enableEarlyTestersUserOwnedGame,
  );
  const isGroupTesterManagementEnabled =
    isGroupEarlyTestersFlagReady &&
    isGroupEarlyTestersEnabled &&
    isEarlyTestersFlagReady &&
    isEarlyTestersEnabled;
  // Runs with the page, so the flags have usually settled before the dialog opens.
  const { isFetched, shouldUseV2, enableProposedIarcQuestionnaire } =
    usePublishingQuestionnaireV2Gate();
  const renderQuestionnaire = useCallback<TPublishingQuestionnaireRenderer>(
    (props) => (
      <CreatorHubPublishingQuestionnaire
        {...props}
        questionnaireVersion={{ isFetched, shouldUseV2, enableProposedIarcQuestionnaire }}
      />
    ),
    [enableProposedIarcQuestionnaire, isFetched, shouldUseV2],
  );
  const universeId =
    typeof router.query.id === 'string' && /^\d+$/.test(router.query.id)
      ? Number(router.query.id)
      : undefined;

  const navigateToExperiencePage = useCallback(
    (path: string) => {
      if (universeId === undefined) {
        return;
      }
      void router.push(`/dashboard/creations/experiences/${String(universeId)}/${path}`);
    },
    [router, universeId],
  );

  const handleClose = useCallback(() => {
    navigateToExperiencePage('overview');
  }, [navigateToExperiencePage]);

  const handleManageReach = useCallback(() => {
    navigateToExperiencePage('audience-reach');
  }, [navigateToExperiencePage]);

  const handleManagePlaytesters = useCallback(() => {
    navigateToExperiencePage('permissions?tab=earlyTesters');
  }, [navigateToExperiencePage]);

  const handleManageAccess = useCallback(
    (isGroupOwned: boolean, isUnrated: boolean) => {
      if (universeId === undefined) {
        return;
      }
      openChangeAccessDialog({ universeId, isGroupOwned, isUnrated });
    },
    [universeId],
  );

  const handleReachPlayersUnder16 = useCallback(() => {
    void router.push(publishingPermissionsPath);
  }, [router]);

  const handlePromoteWithAds = useCallback(() => {
    if (universeId === undefined) {
      return;
    }
    window.open(www.getSponsorExperienceUrl(universeId), '_blank', 'noopener,noreferrer');
  }, [universeId]);

  const handlePlaytest = useCallback((experienceUrl: string) => {
    window.open(experienceUrl, '_blank', 'noopener,noreferrer');
  }, []);

  const handleIdentityVerified = useCallback(
    () => queryClient.invalidateQueries({ queryKey: creatorEligibilityQueryKeyPrefix }),
    [queryClient],
  );

  if (isLoadingGame) {
    return <PageLoading />;
  }

  if (!canConfigure) {
    return <AccessDeniedPage />;
  }

  return (
    <ErrorBoundary fallback={<LoadError onRefresh={refreshPage} />}>
      <Suspense fallback={<PageLoading />}>
        <PublishingAccessBoundary>
          <Publishing
            platform={creatorHubPlatform}
            unifiedLoggerClient={unifiedLoggerClient}
            onClose={handleClose}
            onManageReach={handleManageReach}
            onManageAccess={handleManageAccess}
            onManagePlaytesters={handleManagePlaytesters}
            isGroupTesterManagementEnabled={isGroupTesterManagementEnabled}
            onReachPlayersUnder16={handleReachPlayersUnder16}
            onPromoteWithAds={handlePromoteWithAds}
            onPlaytest={handlePlaytest}
            onIdentityVerified={handleIdentityVerified}
            onOpenStudio={openStudio}
            onNotify={showPublishingNotification}
            renderQuestionnaire={renderQuestionnaire}
            renderAudienceReach={renderAudienceReach}
            openSource='manageAudienceMenu'
          />
          {studioDialog}
        </PublishingAccessBoundary>
      </Suspense>
    </ErrorBoundary>
  );
};

PublishingPage.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    title: (
      <Translate
        translationKey='Heading.ManageAudience'
        namespace='CreatorDashboard.AudienceReach'
      />
    ),
  });
PublishingPage.loggerConfig = { rosId: RosTeams.Publishing };

export default PublishingPage;
