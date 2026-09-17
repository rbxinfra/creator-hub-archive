import { Suspense, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { ErrorBoundary } from '@sentry/nextjs';
import LoadError from '@rbx/creator-publishing/LoadError';
import Publishing from '@rbx/creator-publishing/Publishing';
import type { TPublishingContainerProps } from '@rbx/creator-publishing/Publishing';
import { withTranslation } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import usePublishingTitle from '@modules/creations/common/hooks/usePublishingTitle';
import getStaticFeatureFlaggedCreationsPageLayout from '@modules/creations/common/implementations/getStaticFeatureFlaggedCreationsPageLayout';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const errorImagePath = `${process.env.assetPathPrefix}/common/error.png`;
const publishingPermissionsPath = '/settings/eligibility/publishing-permissions';
const creatorHubPlatform = 'creatorHub' satisfies NonNullable<
  TPublishingContainerProps['platform']
>;

const PublishingPageTitle = withTranslation(
  () => usePublishingTitle(),
  [TranslationNamespace.Publishing],
);

const PublishingPage: NextLayoutPage = () => {
  const router = useRouter();
  const { canConfigure, isLoadingGame } = useCurrentGame();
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

  const handleManagePlaytesters = useCallback(() => {
    navigateToExperiencePage('permissions');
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

  if (isLoadingGame) {
    return <PageLoading />;
  }

  if (!canConfigure) {
    return <AccessDeniedPage />;
  }

  return (
    <ErrorBoundary fallback={<LoadError src={errorImagePath} />}>
      <Suspense fallback={<PageLoading />}>
        <Publishing
          platform={creatorHubPlatform}
          unifiedLoggerClient={unifiedLoggerClient}
          onClose={handleClose}
          onManagePlaytesters={handleManagePlaytesters}
          onManageReach={handleManageReach}
          onReachPlayersUnder16={handleReachPlayersUnder16}
          onPromoteWithAds={handlePromoteWithAds}
        />
      </Suspense>
    </ErrorBoundary>
  );
};

PublishingPage.getPageLayout = (page: ReactNode) =>
  getStaticFeatureFlaggedCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: <PublishingPageTitle />,
  });
PublishingPage.loggerConfig = { rosId: RosTeams.Publishing };

export default PublishingPage;
