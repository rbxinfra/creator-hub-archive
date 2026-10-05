import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { SnackbarProvider } from '@rbx/ui';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
/*
 * NOTE(lucaswang 02-15-2023): Part of the task https://roblox.atlassian.net/browse/DSA-900
 * which introduces a new eslint rule to disallow importing private components from other modules.
 * Should refactor to export private component in the corresponding module's index.ts.
 */
import ExperienceAccessContainer from '@modules/creations/access/containers/ExperienceAccessContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import MarketplacePublishingRequirementsContextProvider from '@modules/marketplacePublishingRequirements/MarketplacePublishingRequirementsProvider';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * Legacy `/access` route: when the updated publishing flow is on, Advanced Settings
 * lives at `/advanced-settings`.
 */
const Access: NextLayoutPage = () => {
  const router = useRouter();
  const { ready, value: isUpdatedPublishingFlowEnabledValue } = useFlag(
    isUpdatedPublishingFlowEnabled,
  );

  useEffect(() => {
    if (!router.isReady || !ready || !isUpdatedPublishingFlowEnabledValue) {
      return;
    }

    const { id, ...query } = router.query;
    if (typeof id !== 'string') {
      return;
    }

    void router.replace({
      pathname: `/dashboard/creations/experiences/${id}/advanced-settings`,
      query,
    });
  }, [router, ready, isUpdatedPublishingFlowEnabledValue]);

  if (!ready || isUpdatedPublishingFlowEnabledValue) {
    return <PageLoading />;
  }

  return (
    <Authenticated>
      <MarketplacePublishingRequirementsContextProvider>
        <SnackbarProvider>
          <ExperienceAccessContainer />
        </SnackbarProvider>
      </MarketplacePublishingRequirementsContextProvider>
    </Authenticated>
  );
};

Access.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.Access' />,
  });
Access.loggerConfig = { rosId: RosTeams.CollaborativeTools };

export default Access;
