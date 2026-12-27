import type { NextLayoutPage } from 'next';
import { analyticsAgentNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import ExperienceAnalyticsAIChatPageContainer from '@modules/experience-analytics/pages/AIChat/AIChatPageContainer';
import getAnalyticsAssistantPageLayout from '@modules/experience-analytics/pages/AIChat/getAnalyticsAssistantPageLayout';

const AnalyticsAgent: NextLayoutPage = () => {
  return <ExperienceAnalyticsAIChatPageContainer />;
};

AnalyticsAgent.getPageLayout = (page) =>
  getAnalyticsAssistantPageLayout(page, analyticsAgentNavigationItem);
AnalyticsAgent.loggerConfig = { rosId: RosTeams.Analytics };

export default AnalyticsAgent;
