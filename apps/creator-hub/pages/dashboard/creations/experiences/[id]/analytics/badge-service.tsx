import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { SnackbarProvider } from '@rbx/ui';
import { isBadgeServiceAnalyticsEnabled } from '@generated/flags/extendedServices';
import Authenticated from '@modules/authentication/Authenticated';
import { analyticsBadgeServiceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import BadgeServicePageContent from '@modules/cloud-services/insights/pages/BadgeServicePageContent';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';

const BadgeServiceAnalyticsPage: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(isBadgeServiceAnalyticsEnabled);

  if (!ready) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  return (
    <Authenticated>
      <SnackbarProvider>
        <BadgeServicePageContent />
      </SnackbarProvider>
    </Authenticated>
  );
};

BadgeServiceAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { navigationItem: analyticsBadgeServiceNavigationItem });
BadgeServiceAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default BadgeServiceAnalyticsPage;
