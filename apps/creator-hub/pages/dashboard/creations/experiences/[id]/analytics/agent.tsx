import type { NextLayoutPage } from 'next';
import { analyticsAgentNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import GameLeftNavigation from '@modules/creations/common/components/GameLeftNavigation';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import ExperienceAnalyticsAIChatPageContainer from '@modules/experience-analytics/pages/AIChat/AIChatPageContainer';
import AnalyticsAssistantHistoryRail from '@modules/experience-analytics/pages/AIChat/AnalyticsAssistantHistoryRail';

const AnalyticsAgent: NextLayoutPage = () => {
  return <ExperienceAnalyticsAIChatPageContainer />;
};

AnalyticsAgent.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, {
    navigationItem: analyticsAgentNavigationItem,
    omitPageTitle: true,
    secondaryRail: <AnalyticsAssistantHistoryRail fallback={<GameLeftNavigation />} />,
  });
AnalyticsAgent.loggerConfig = { rosId: RosTeams.Analytics };

export default AnalyticsAgent;
