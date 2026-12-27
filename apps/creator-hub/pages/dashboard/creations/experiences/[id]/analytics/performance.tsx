import type { NextLayoutPage } from 'next';
import { analyticsPerformanceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import PerformancePageRAQIContent from '@modules/experience-monitoring/pages/PerformancePageV2/PerformancePageContentContainer';
import PerformancePageTitle from '@modules/experience-monitoring/pages/PerformancePageV2/PerformancePageTitle';

const PerformanceAnalyticsPage: NextLayoutPage = () => {
  return <PerformancePageRAQIContent />;
};

PerformanceAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, {
    navigationItem: analyticsPerformanceNavigationItem,
    titleOverride: <PerformancePageTitle />,
  });
PerformanceAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics, priority: 'P1' };

export default PerformanceAnalyticsPage;
