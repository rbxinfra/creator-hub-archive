import type { NextLayoutPage } from 'next';
import { analyticsEngagementNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import getUniverseAnalyticsShellLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsShellLayout';
import ExperienceAnalyticsEngagementPage from '@modules/experience-analytics/pages/EngagementPageV2/EngagementPageRAQIV2';

const EngagementAnalyticsPage: NextLayoutPage = () => {
  return <ExperienceAnalyticsEngagementPage />;
};

EngagementAnalyticsPage.getPageLayout = (page) =>
  getUniverseAnalyticsShellLayout(page, { title: analyticsEngagementNavigationItem.title.key });
EngagementAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default EngagementAnalyticsPage;
