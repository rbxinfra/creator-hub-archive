import { Suspense, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { ErrorBoundary } from '@sentry/nextjs';
import LoadError from '@rbx/creator-publishing/LoadError';
import Publishing from '@rbx/creator-publishing/Publishing';
import type {
  TPublishingContainerProps,
  TPublishingQuestionnaireRenderer,
} from '@rbx/creator-publishing/Publishing';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import AudienceReachV3Container from '@modules/audience-reach/v3/components/AudienceReachV3Container';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import CreatorHubPublishingQuestionnaire from '@modules/creations/publishing/components/CreatorHubPublishingQuestionnaire';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import useStudioEditPlaceLauncher from '@modules/miscellaneous/hooks/useStudioEditPlaceLauncher';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const publishingPermissionsPath = '/settings/eligibility/publishing-permissions';
const creatorHubPlatform = 'creatorHub' satisfies NonNullable<
  TPublishingContainerProps['platform']
>;
const refreshPage = () => window.location.reload();
const renderQuestionnaire: TPublishingQuestionnaireRenderer = (props) => (
  <CreatorHubPublishingQuestionnaire {...props} />
);

const PublishingPage: NextLayoutPage = () => {
  const router = useRouter();
  const { canConfigure, isLoadingGame } = useCurrentGame();
  const { launch: openStudio, dialog: studioDialog } = useStudioEditPlaceLauncher();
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

  if (isLoadingGame) {
    return <PageLoading />;
  }

  if (!canConfigure) {
    return <AccessDeniedPage />;
  }

  return (
    <div className='flex flex-col gap-xxlarge'>
      <ErrorBoundary fallback={<LoadError onRefresh={refreshPage} />}>
        <Suspense fallback={<PageLoading />}>
          <>
            <Publishing
              platform={creatorHubPlatform}
              unifiedLoggerClient={unifiedLoggerClient}
              onClose={handleClose}
              onManageReach={handleManageReach}
              onReachPlayersUnder16={handleReachPlayersUnder16}
              onPromoteWithAds={handlePromoteWithAds}
              onPlaytest={handlePlaytest}
              onOpenStudio={openStudio}
              renderQuestionnaire={renderQuestionnaire}
            />
            {studioDialog}
          </>
        </Suspense>
      </ErrorBoundary>
      {/* Kept outside the publishing boundary so a checklist failure leaves publishing usable. */}
      <ErrorBoundary fallback={<div />}>
        <div className='max-width-[800px]'>
          <AudienceReachV3Container />
        </div>
      </ErrorBoundary>
    </div>
  );
};

PublishingPage.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate translationKey='Heading.Publishing' namespace='CreatorDashboard.Publishing' />
    ),
  });
PublishingPage.loggerConfig = { rosId: RosTeams.Publishing };

export default PublishingPage;
