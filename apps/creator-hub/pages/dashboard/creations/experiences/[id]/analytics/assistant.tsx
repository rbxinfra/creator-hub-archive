import type { NextLayoutPage } from 'next';
import { analyticsAssistantNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import getAnalyticsAssistantPageLayout from '@modules/experience-analytics/pages/AIChat/getAnalyticsAssistantPageLayout';
import AssistantPage from '@modules/experience-analytics/pages/Assistant/AssistantPageContainer';

const AnalyticsExploreMode: NextLayoutPage = () => {
  return <AssistantPage />;
};

AnalyticsExploreMode.getPageLayout = (page) =>
  getAnalyticsAssistantPageLayout(page, analyticsAssistantNavigationItem);
AnalyticsExploreMode.loggerConfig = { rosId: RosTeams.Analytics };

export default AnalyticsExploreMode;
