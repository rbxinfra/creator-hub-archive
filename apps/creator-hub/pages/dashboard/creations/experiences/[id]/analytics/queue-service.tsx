import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { isQueueServiceAnalyticsEnabled } from '@generated/flags/extendedServices';
import { analyticsQueueServiceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import QueueServicePageContent from '@modules/cloud-services/insights/pages/QueueServicePageContent';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';

const QueueServiceAnalyticsPage: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(isQueueServiceAnalyticsEnabled);

  if (!ready) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  return <QueueServicePageContent />;
};

QueueServiceAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { navigationItem: analyticsQueueServiceNavigationItem });
QueueServiceAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default QueueServiceAnalyticsPage;
