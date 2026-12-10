import type { FC, PropsWithChildren, ReactNode } from 'react';
import useAssistantNavigationRail from '@modules/analytics-assistant/components/layout/useAssistantNavigationRail';
import type { AnalyticsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import { analyticsAssistantNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import GameLeftNavigation from '@modules/creations/common/components/GameLeftNavigation';
import getUniverseAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import AnalyticsAssistantHistoryRail, {
  useAnalyticsAssistantHistoryAccess,
} from './AnalyticsAssistantHistoryRail';

const AssistantNavigationLayout: FC<PropsWithChildren<{ requireSummaryReportChat: boolean }>> = ({
  children,
  requireSummaryReportChat,
}) => {
  const { canViewHistory, isHistoryLayoutEnabled } =
    useAnalyticsAssistantHistoryAccess(requireSummaryReportChat);
  useAssistantNavigationRail(canViewHistory, isHistoryLayoutEnabled);
  return children;
};

export default function getAnalyticsAssistantPageLayout(
  page: NonNullable<ReactNode>,
  navigationItem: AnalyticsNavigationItem,
) {
  const requireSummaryReportChat = navigationItem === analyticsAssistantNavigationItem;
  return getUniverseAnalyticsPageLayout(
    <AssistantNavigationLayout requireSummaryReportChat={requireSummaryReportChat}>
      {page}
    </AssistantNavigationLayout>,
    {
      navigationItem,
      omitPageTitle: true,
      secondaryRail: (
        <AnalyticsAssistantHistoryRail
          fallback={<GameLeftNavigation />}
          requireSummaryReportChat={requireSummaryReportChat}
        />
      ),
    },
  );
}
