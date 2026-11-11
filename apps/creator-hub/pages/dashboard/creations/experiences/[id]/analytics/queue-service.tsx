import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { isQueueServiceAnalyticsEnabled } from '@generated/flags/extendedServices';
import Authenticated from '@modules/authentication/Authenticated';
import { analyticsQueueServiceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import QueueServiceTabs from '@modules/cloud-services/queue-service/components/QueueServiceTabs';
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

  return (
    <Authenticated>
      <QueueServiceTabs />
    </Authenticated>
  );
};

QueueServiceAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { navigationItem: analyticsQueueServiceNavigationItem });
QueueServiceAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default QueueServiceAnalyticsPage;
